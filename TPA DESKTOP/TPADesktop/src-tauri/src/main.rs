// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::{clone, result};
use std::sync::Mutex;
use chrono::{Local, NaiveDate, NaiveDateTime, NaiveTime};
use cynic::{Operation, OperationBuildError, QueryBuilder};
use mysql::prelude::{FromRow, Queryable, ToValue};
use mysql::{params, Conn, Pool, PooledConn, Value};
use serde::{Deserialize, Serialize};
use cynic::http::SurfExt;
use cynic::{self, Id};
use tauri::State;
use bcrypt::{hash, verify, DEFAULT_COST};
use redis::{Commands, Client, Connection};



// Learn more about Tauri commands at https://tauri.app/v1/guides/features/command

#[cynic::schema("users")]
mod schema {}
#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query")]
pub struct GetAllUser {
    pub get_all_user: Vec<User>,
}

#[derive(Debug, Clone)]
struct RedisState {
    client: Client,
}

impl RedisState {
    pub fn new(redis_url: &str) -> Self {
        let client = Client::open(redis_url).expect("Invalid Redis URL");
        Self { client }
    }

    pub fn get_connection(&self) -> Connection {
        self.client.get_connection().expect("Failed to connect to Redis")
    }
}

#[derive(cynic::QueryFragment, Debug, Serialize)]
pub struct User {
    #[cynic(rename = "bn_number")]
    pub bn_number: cynic::Id,
    pub initial: Option<String>,
    pub major: String,
    pub name: String,
    pub nim: String,
    pub role: String,
}

#[derive(cynic::QueryVariables, Debug)]
pub struct GetPasswordByNIMQueryVariables<'a> {
    pub nim: &'a str,
}

#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query", variables = "GetPasswordByNIMQueryVariables")]
pub struct GetPasswordByNIMQuery {
    #[arguments(nim: $nim)]
    #[cynic(rename = "getPasswordByNIM")]
    pub get_password_by_nim: String,
}

#[derive(cynic::QueryVariables, Debug)]
pub struct GetEnrollmentClassCodeBySubjectCodeQueryVariables<'a> {
    pub subject_code: &'a str,
}

#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query", variables = "GetEnrollmentClassCodeBySubjectCodeQueryVariables")]
pub struct GetEnrollmentClassCodeBySubjectCodeQuery {
    #[arguments(subject_code: $subject_code)]
    pub get_enrollment_class_code_by_subject_code: Option<Vec<String>>,
}

#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query")]
pub struct GetAllSubjectQuery {
    pub get_all_subject: Vec<Subject>,
}

#[derive(cynic::QueryFragment, Debug,Serialize)]
pub struct Subject {
    #[cynic(rename = "subject_code")]
    pub subject_code: String,
    #[cynic(rename = "subject_name")]
    pub subject_name: String,
}

#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query")]
pub struct GetAllEnrollmentQuery {
    pub get_all_enrollment: Option<Vec<Option<Enrollment>>>,
}

#[derive(cynic::QueryFragment, Debug, Serialize)]
pub struct Enrollment {
    #[cynic(rename = "class_code")]
    pub class_code: String,
    pub nim: String,
    #[cynic(rename = "subject_code")]
    pub subject_code: String,
}


#[derive(cynic::QueryFragment, Debug)]
#[cynic(graphql_type = "Query")]
pub struct GetAllRoomQuery {
    pub get_all_room: Vec<Room>,
}

#[derive(cynic::QueryFragment, Debug, Serialize)]
pub struct Room {
    #[cynic(rename = "room_capacity")]
    pub room_capacity: i32,
    #[cynic(rename = "room_number")]
    pub room_number: String,
    pub campus: String,
}

#[tauri::command]
async fn get_all_room() -> Result<Vec<Room>,()> {
    let operation = GetAllRoomQuery::build(());
    let response = surf::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
        .run_graphql(operation)
        .await
        .unwrap();

    Ok(response.data.unwrap().get_all_room)
}


#[tauri::command]
async fn get_all_subject() -> Result<Vec<Subject>, ()> {
    let operation = GetAllSubjectQuery::build(());
    let response = surf::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
        .run_graphql(operation)
        .await
        .unwrap();

    Ok(response.data.unwrap().get_all_subject)
}

#[tauri::command]
async fn get_all_enrollment() -> Result<Vec<Enrollment>, String> {
    let operation = GetAllEnrollmentQuery::build(());
    let response = surf::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
        .run_graphql(operation)
        .await
        .map_err(|e| format!("Failed to run graphql operation: {}", e))?;

    match response.data.unwrap().get_all_enrollment {
        Some(enrollments) => {
            let flattened_enrollments: Vec<Enrollment> = enrollments.into_iter()
                .filter_map(|enrollment| enrollment)
                .collect();
            Ok(flattened_enrollments)
        },
        None => Ok(vec![]),
    }
}


#[tauri::command]
async fn get_class_by_subject_code(subject_code: String) -> Result<Option<Vec<String>>, String> {
    let operation = GetEnrollmentClassCodeBySubjectCodeQuery::build(GetEnrollmentClassCodeBySubjectCodeQueryVariables {
        subject_code: subject_code.as_str(),
    });

    let response = surf::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
        .run_graphql(operation)
        .await
        .map_err(|err| format!("Failed to fetch user data: {}", err))?;

    if let Some(data) = response.data {
        Ok(data.get_enrollment_class_code_by_subject_code)
    } else {
        Err("Class not found".to_string())
    }
}

#[tauri::command]
async fn fetch_subjects_from_database(mysql_pool: State<'_, Pool>) -> Result<Vec<Subject>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = "SELECT subject_code, subject_name FROM subjects";
    let subjects: Vec<Subject> = conn.query_map(
        query,
        |(subject_code, subject_name)| Subject { subject_code, subject_name }
    ).map_err(|e| format!("Failed to query subjects: {}", e))?;
    Ok(subjects)
}

#[tauri::command]
async fn search_subjects_in_database(keyword: String, mysql_pool: State<'_, Pool>) -> Result<Vec<Subject>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = r"SELECT subject_code, subject_name FROM subject
                  WHERE subject_name LIKE :keyword OR subject_code LIKE :keyword";
    let search_keyword = format!("%{}%", keyword);
    let subjects: Vec<Subject> = conn.exec_map(
        query,
        params! {
            "keyword" => search_keyword,
        },
        |(subject_code, subject_name)| Subject { subject_code, subject_name }
    ).map_err(|e| format!("Failed to search subjects: {}", e))?;
    Ok(subjects)
}


#[tauri::command]
async fn get_all_user() -> Result<Vec<User>, ()>{
    let operation = GetAllUser::build(());
    let response = surf::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
    .run_graphql(operation)
    .await
    .unwrap();

    return Ok(response.data.unwrap().get_all_user);
}

#[tauri::command]
async fn get_all_users(mysql_pool: State<'_, Pool>) -> Result<Vec<User>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = "SELECT nim, name, role, initial, bnnumber, major FROM users";
    let users: Vec<User> = conn.query_map(
        query,
        |(nim, name, role, initial, bn_number, major): (String, String, String, Option<String>, String, String)| User {
            nim,
            name,
            role,
            initial,
            bn_number: Id::new(bn_number),
            major,
        }
    ).map_err(|e| format!("Failed to query users: {}", e))?;
    Ok(users)
}

#[tauri::command]
async fn search_users(keyword: String, mysql_pool: State<'_, Pool>) -> Result<Vec<User>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = r"SELECT nim, name, role, initial, bnnumber, major FROM users
                  WHERE name LIKE :keyword OR initial LIKE :keyword OR nim LIKE :keyword";
    let search_keyword = format!("%{}%", keyword);
    let users: Vec<User> = conn.exec_map(
        query,
        params! {
            "keyword" => search_keyword,
        },
        |(nim, name, role, initial, bn_number, major): (String, String, String, Option<String>, String, String)| User {
            nim,
            name,
            role,
            initial,
            bn_number: Id::new(bn_number),
            major,
        }
    ).map_err(|e| format!("Failed to search users: {}", e))?;
    Ok(users)
}

#[tauri::command]
async fn filter_users_by_role(role: String, mysql_pool: State<'_, Pool>) -> Result<Vec<User>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = "SELECT nim, name, role, initial, bnnumber, major FROM users WHERE role = :role";
    let users: Vec<User> = conn.exec_map(
        query,
        params! {
            "role" => role,
        },
        |(nim, name, role, initial, bn_number, major): (String, String, String, Option<String>, String, String)| User {
            nim,
            name,
            role,
            initial,
            bn_number: Id::new(bn_number),
            major,
        }
    ).map_err(|e| format!("Failed to filter users by role: {}", e))?;
    Ok(users)
}

#[tauri::command]
async fn edit_user_role(nim: String, new_role: String, mysql_pool: State<'_, Pool>) -> Result<(), String> {
    println!("Attempting to update role for NIM: {}, New Role: {}", nim, new_role);
    let mut conn = mysql_pool.get_conn().map_err(|e| {
        let err_msg = format!("Failed to get connection: {}", e);
        println!("{}", err_msg);
        err_msg
    })?;
    let query = "UPDATE users SET role = :new_role WHERE nim = :nim";
    let result = conn.exec_drop(
        query,
        params! {
            "nim" => nim.clone(),
            "new_role" => new_role.clone(),
        },
    ).map_err(|e| {
        let err_msg = format!("Failed to update user role: {}", e);
        println!("{}", err_msg);
        err_msg
    })?;
    let affected_rows = conn.affected_rows();
    if affected_rows == 0 {
        let err_msg = format!("No rows were updated. Check if NIM '{}' exists.", nim);
        println!("{}", err_msg);
        return Err(err_msg);
    }

    println!("Successfully updated role for NIM: {}, New Role: {}", nim, new_role);

    Ok(())
}

#[derive(Serialize, Debug, Deserialize, Clone)]
pub struct TransactionHeader {
    transaction_id: String,
    transaction_date: String,
    subject_code: String,
    transaction_start_time: String,
    transaction_end_time: String,
    transaction_room: i32,
    transaction_status: String,
    proctoring_assistant: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
struct AllocationResult {
    mapped_students: Vec<String>,
    unmapped_students: Vec<(String, String, String)>, // (nim, name, reason)
}

#[derive(Debug, Serialize, Deserialize)]
struct StudentSchedule {
    nim: String,
    subject_code: String,
    transaction_date: String,
    exam_start_time: String,
    exam_end_time: String,
}

#[derive(Serialize, Deserialize, Clone)]
struct UserWeb{
    nim: String,
    name: String,
    role: String,
    initial: String,
    bn_number: String,
    major: String
}

struct CurUserWeb{
    user: Mutex<Option<UserWeb>>
}

struct CurTranWeb{
    transaction: Mutex<Option<TransactionHeader>>
}

struct CurRepWeb{
    report: Mutex<Option<Report>>
}

struct MySqlConfig{
    user: String,
    password: String,
    host: String,
    database: String
}

impl MySqlConfig {
    fn new(user: String, password: String, host: String, database: String) -> Self {
        return Self{
            user, password, host, database
        };
    }
    fn format_url(&self) -> String{
        return format!("mysql://{}:{}@{}/{}",
            self.user, self.password, self.host, self.database
        );
    }
}

#[tauri::command]
fn login(
    username: String,
    password: String,
    mysql_pool: State<Pool>,
    cur_user: State<CurUserWeb>
) -> Result<UserWeb, String> {
    let username_lower = username.to_lowercase();

    let (role, column) = if username_lower.len() == 10 {
        ("student", "nim")
    } else if username_lower.len() == 6 {
        ("assistant", "initial")
    } else {
        return Err("Invalid username length".to_string());
    };
    let mut conn = match mysql_pool.get_conn() {
        Ok(conn) => conn,
        Err(e) => return Err(format!("Failed to get connection: {}", e)),
    };
    let query = format!(
        "SELECT PasswordHash FROM users WHERE {} = :username AND role = :role",
        column
    );
    let result: Option<String> = match conn.exec_first(
        &query,
        params! {
            "username" => &username,
            "role" => role,
        }
    ) {
        Ok(result) => result,
        Err(e) => return Err(format!("Failed to execute query: {}", e)),
    };

    let stored_password_hash = match result {
        Some(hash) => hash,
        None => return Err("User not found".to_string()),
    };

    if verify(&password, &stored_password_hash).is_ok() {
        let query_user = format!(
            "SELECT Name, NIM, Role, Initial, BNNumber, Major FROM users WHERE {} = :username AND role = :role",
            column
        );
        let user_details: Option<(String, String, String, String, String, String)> = match conn.exec_first(
            &query_user,
            params! {
                "username" => &username,
                "role" => role,
            }
        ) {
            Ok(result) => result,
            Err(e) => return Err(format!("Failed to execute query: {}", e)),
        };

        let (name, nim, role, initial, bn_number, major) = match user_details {
            Some(details) => details,
            None => return Err("User details not found".to_string()),
        };

        let user = UserWeb {
            nim,
            name,
            role,
            initial,
            bn_number,
            major,
        };
        cur_user.user.lock().unwrap().replace(user.clone());
        return Ok(user);
    }

    Err("Invalid password".to_string())
}

#[tauri::command]
    fn get_current_user(cur_user: State<CurUserWeb>) -> Option<UserWeb>{
        return cur_user.user.lock().unwrap().clone();
    }

#[tauri::command]
fn logout(cur_user: State<CurUserWeb>) -> Result<bool, String> {
    let mut user = cur_user.user.lock().unwrap();
    *user = None;
    Ok(true)
}

#[tauri::command]
    async fn insert_all_data(mysql_pool: State<'_, mysql::Pool>) -> Result<(), String> {
        let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

        let all_user = get_all_user().await.unwrap();

        for user in all_user {
            let operation = GetPasswordByNIMQuery::build(GetPasswordByNIMQueryVariables { nim: &user.nim });
            let response = surf
                ::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
                .run_graphql(operation).await;

            let password_hash = if let Ok(response) = response {
                response.data.unwrap().get_password_by_nim
            } else {
                return Err("Failed to get password hash".to_string());
            };

            let bn_number_str = serde_json::to_string(&user.bn_number).expect("Id fail");

            let result = conn.exec_drop(
                r"INSERT INTO users (BNNumber, Name, Major, Initial, Nim, Role, PasswordHash)
                SELECT :bn_number, :name, :major, :initial, :nim, :role, :password_hash
                WHERE NOT EXISTS (
                    SELECT 1 FROM users WHERE nim = :nim
                );",
                params! {
                    "bn_number" => &bn_number_str[1..],
                    "nim" => &user.nim,
                    "name" => &user.name,
                    "major" => &user.major,
                    "initial" => &user.initial ,
                    "role" => &user.role,
                    "password_hash" => password_hash,
                }
            );

            if let Err(e) = result {
                println!("error: {:?}", e);
                return Err(format!("Failed to insert user: {:?}", e));
            }
        }

        Ok(())
    }

#[tauri::command]
async fn insert_all_data_subject(mysql_pool: State<'_, mysql::Pool>) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let all_subject = get_all_subject().await.unwrap();

    for subject in all_subject {
        let operation = GetAllSubjectQuery::build(());
        let response = surf
            ::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
            .run_graphql(operation).await;

        let result = conn.exec_drop(
            r"INSERT INTO subject (subject_code, subject_name)
            SELECT :subject_code, :subject_name
            WHERE NOT EXISTS (
            SELECT 1 FROM subject WHERE subject_code = :subject_code
            );",
                params! {
                    "subject_code" => &subject.subject_code,
                    "subject_name" => &subject.subject_name
                }
            );

            if let Err(e) = result {
                println!("error: {:?}", e);
                return Err(format!("Failed to insert subject: {:?}", e));
            }
        }

    Ok(())
}

#[tauri::command]
async fn insert_all_data_room(mysql_pool: State<'_, mysql::Pool>) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let all_room = get_all_room().await.unwrap();

    for room in all_room {
        let operation = GetAllRoomQuery::build(());
        let response = surf
            ::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
            .run_graphql(operation).await;

        let result = conn.exec_drop(
            r"INSERT INTO room (room_capacity, room_number, campus)
            SELECT :room_capacity, :room_number, :campus WHERE NOT EXISTS (SELECT 1 FROM room WHERE room_number = :room_number);",
                params! {
                    "room_capacity" => &room.room_capacity,
                    "room_number" => &room.room_number,
                    "campus" => &room.campus
                }
            );

            if let Err(e) = result {
                println!("error: {:?}", e);
                return Err(format!("Failed to insert subject: {:?}", e));
            }
        }

    Ok(())
}

#[tauri::command]
async fn insert_all_data_enrollment(mysql_pool: State<'_, mysql::Pool>) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let all_enrollment = get_all_enrollment().await.unwrap();

    for enrollment in all_enrollment {
        let operation = GetAllEnrollmentQuery::build(());
        let response = surf
            ::post("https://academic-slc.apps.binus.ac.id/tpa-241/query")
            .run_graphql(operation).await;

        let result = conn.exec_drop(
            r"INSERT INTO enrollment (class_code, nim, subject_code)
            SELECT :class_code, :nim, :subject_code
            WHERE NOT EXISTS (
            SELECT 1 FROM enrollment WHERE class_code = :class_code
            );",
            params! {
                "class_code" => &enrollment.class_code,
                "nim" => &enrollment.nim,
                "subject_code" => &enrollment.subject_code
            }
        );
            if let Err(e) = result {
                println!("error: {:?}", e);
                return Err(format!("Failed to insert subject: {:?}", e));
            }
        }

    Ok(())
}

#[tauri::command]
fn verif_password(input_password: &str,hash_password: &str) -> bool {
    let isSame = verify(input_password, hash_password);
    if isSame.is_ok() {
        let isSame = isSame.unwrap();
        return isSame;
    }else{
        return false;
    }
}

#[tauri::command]
fn check_change_password(
    nim: &str,
    old_password: &str,
    mysql_pool: State<Pool>
    ) -> Result<bool, String> {
    let mut conn: PooledConn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {:?}", e))?;
    let result: Option<String> = conn.exec_first(
        "SELECT PasswordHash FROM users WHERE NIM = :nim",
        params! {
            "nim" => nim,
        }
    ).map_err(|e| format!("Failed to execute query: {:?}", e))?;

    if let Some(stored_password) = result {
        if bcrypt::verify(old_password, &stored_password).map_err(|e| format!("Password verification failed: {:?}", e))? {
            Ok(true)
        } else {
            Ok(false)
        }
    } else {
        Ok(false)
    }
}

#[tauri::command]
fn change_password(
    nim_code: String,
    old_password: String,
    new_password: String,
    confirm_new_password: String,
    mysql_pool: State<Pool>,
) -> Result<bool, String> {

    let is_old_password_correct = check_change_password(&nim_code, &old_password, mysql_pool.clone())?;
    if !is_old_password_correct {
        return Err("Old password is incorrect".to_string());
    }


    if new_password != confirm_new_password {
        return Err("New password and confirm new password do not match".to_string());
    }


    let new_password_hash = bcrypt::hash(&new_password, bcrypt::DEFAULT_COST)
        .map_err(|e| format!("Failed to hash new password: {:?}", e))?;


    let mut conn = mysql_pool.get_conn().map_err(|err| format!("Failed to get MySQL connection: {:?}", err))?;


    let query = "UPDATE users SET PasswordHash = :password WHERE NIM = :nim";
    conn.exec_drop(
        query,
        params! {
            "password" => new_password_hash,
            "nim" => nim_code,
        },
    ).map_err(|err| format!("Failed to execute UPDATE query: {:?}", err))?;
    Ok(true)
}


#[tauri::command]
async fn fetch_subjects(mysql_pool: State<'_, Pool>) -> Result<Vec<Subject>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to acquire database connection: {}", e))?;
    let rows: Vec<Subject> = conn.query_map(
        "SELECT subject_code, subject_name FROM subject",
        |(subject_code, subject_name)| Subject { subject_code, subject_name }
    ).map_err(|e| format!("Failed to fetch subjects: {}", e))?;
    Ok(rows)
}

#[tauri::command]
async fn fetch_classes(pool: State<'_, Pool>, subject_code: String) -> Result<Vec<Enrollment>, String> {
    let mut conn = pool.get_conn().map_err(|e| format!("Failed to acquire database connection: {}", e))?;
    let query = format!(
        "SELECT e.class_code, e.nim, e.subject_code \
         FROM enrollment e \
         JOIN subject s ON e.subject_code = s.subject_code \
         WHERE e.subject_code = '{}'",
        subject_code
    );
    let rows: Vec<Enrollment> = conn.query_map(query, |(class_code, nim, subject_code)| {
        Enrollment { class_code, nim, subject_code }
    }).map_err(|e| format!("Failed to fetch classes: {}", e))?;
    Ok(rows)
}

#[tauri::command]
async fn fetch_rooms(pool: State<'_, Pool>) -> Result<Vec<Room>, String> {
    let mut conn = pool.get_conn().map_err(|e| format!("Failed to acquire database connection: {}", e))?;
    let query = "SELECT room_capacity, room_number, campus FROM room";
    let rows: Vec<Room> = conn.query_map(query, |(room_capacity, room_number, campus)| {
        Room { room_capacity, room_number, campus }
    }).map_err(|e| format!("Failed to fetch rooms: {}", e))?;
    Ok(rows)
}

#[tauri::command]
async fn allocate_students(
    mysql_pool: State<'_, Pool>,
    subject_code: String,
    subject_name: String,
    class_codes: Vec<String>,
    exam_date: String,
    exam_start_time: String,
    exam_end_time: String,
    room_number: String,
) -> Result<AllocationResult, String> {
    let mut conn = mysql_pool
        .get_conn()
        .map_err(|e| format!("Failed to acquire database connection: {}", e))?;

    let exam_date_parsed = NaiveDate::parse_from_str(&exam_date, "%Y-%m-%d")
        .map_err(|e| format!("Invalid exam date format: {}", e))?;
    let today = chrono::Utc::today().naive_utc();
    if exam_date_parsed <= today {
        return Err("Exam date must be in the future".to_string());
    }

    let class_codes_str = class_codes
        .iter()
        .map(|code| format!("'{}'", code))
        .collect::<Vec<_>>()
        .join(",");
    let enrolled_students: Vec<Enrollment> = conn.query_map(
        format!(
            "SELECT class_code, nim, subject_code FROM enrollment WHERE subject_code = '{}' AND class_code IN ({})",
            subject_code, class_codes_str
        ),
        |(class_code, nim, subject_code)| Enrollment {
            class_code,
            nim,
            subject_code,
        },
    ).map_err(|e| format!("Failed to fetch enrolled students: {}", e))?;

    let student_schedules: Vec<StudentSchedule> = conn.query_map(
        "SELECT nim, subject_code, transaction_date, exam_start_time, exam_end_time FROM student_schedule",
        |(nim, subject_code, transaction_date, exam_start_time, exam_end_time)| StudentSchedule {
            nim,
            subject_code,
            transaction_date,
            exam_start_time,
            exam_end_time,
        },
    ).map_err(|e| format!("Failed to fetch student schedules: {}", e))?;

    let room_capacity: i32 = conn.query_first(
        format!(
            "SELECT room_capacity FROM room WHERE room_number = '{}'",
            room_number
        )
    ).map_err(|e| format!("Failed to fetch room capacity: {}", e))?.unwrap_or(0);

    let mut mapped_students = Vec::new();
    let mut unmapped_students = Vec::new();
    let mut seat_number = 1;

    let exam_start = NaiveTime::parse_from_str(&exam_start_time, "%H:%M").unwrap();
    let exam_end = NaiveTime::parse_from_str(&exam_end_time, "%H:%M").unwrap();

    for student in enrolled_students {
        let student_name: Option<String> = conn.exec_first(
            "SELECT name FROM users WHERE nim = :nim",
            params! {
                "nim" => &student.nim,
            },
        ).map_err(|e| format!("Failed to fetch student name: {}", e))?;

        if student_schedules.iter().any(|s| s.nim == student.nim && s.subject_code == subject_code) {
            unmapped_students.push((
                student.nim.clone(),
                student_name.unwrap_or_else(|| "N/A".to_string()),
                "Already assigned exam with same subject code".to_string()
            ));
            continue;
        }
        let exam_start = NaiveTime::parse_from_str(&exam_start_time, "%H:%M").unwrap();
        let exam_end = NaiveTime::parse_from_str(&exam_end_time, "%H:%M").unwrap();
        if student_schedules.iter().any(|s| {
        s.nim == student.nim && (
            (NaiveTime::parse_from_str(&s.exam_start_time, "%H:%M").unwrap() <= exam_end && NaiveTime::parse_from_str(&s.exam_end_time, "%H:%M").unwrap() >= exam_start)
            )
        }) {
        unmapped_students.push((
            student.nim.clone(),
            student_name.unwrap_or_else(|| "N/A".to_string()),
            "Schedule clash".to_string()
        ));
        continue;
    }

        if mapped_students.len() >= room_capacity as usize {
            unmapped_students.push((student.nim.clone(), "".to_string(), "Room capacity exceeded".to_string()));
            break;
        }

        mapped_students.push(student.nim.clone());
    }

    let transaction_exists: bool = conn.exec_first(
        "SELECT EXISTS(
            SELECT 1
            FROM transaction_header
            WHERE subject_code = :subject_code
              AND transaction_date = :transaction_date
              AND transaction_start_time = :transaction_start_time
              AND transaction_end_time = :transaction_end_time
        )",
        params! {
            "subject_code" => &subject_code,
            "transaction_date" => &exam_date,
            "transaction_start_time" => &exam_start_time,
            "transaction_end_time" => &exam_end_time,
        }
    ).map_err(|e| format!("Failed to check for existing transaction: {}", e))?
    .unwrap_or(false);

    if transaction_exists {
        return Err("A transaction with the same subject code, date, start time, and end time already exists.".to_string());
    }

    let transaction_id = format!("TR{}", Local::now().timestamp());

    conn.exec_drop(
        r"INSERT INTO transaction_header (transaction_id, transaction_date, subject_code, subject_name, transaction_start_time, transaction_end_time, transaction_room, transaction_status)
            VALUES (:transaction_id, :transaction_date, :subject_code, :subject_name, :transaction_start_time, :transaction_end_time, :transaction_room, :transaction_status)",
        params! {
            "transaction_id" => &transaction_id,
            "transaction_date" => &exam_date,
            "subject_code" => &subject_code,
            "subject_name" => &subject_name,
            "transaction_start_time" => &exam_start_time,
            "transaction_end_time" => &exam_end_time,
            "transaction_room" => &room_number,
            "transaction_status" => "Confirmed",
        },
    ).map_err(|e| format!("Failed to insert transaction header: {}", e))?;

    let mut seat_number = 1;
    for nim in &mapped_students {
        println!("Inserting student schedule for NIM: {}", nim);
        conn.exec_drop(
            r"INSERT INTO student_schedule (transaction_id, nim, subject_code, transaction_date, exam_start_time, exam_end_time)
                VALUES (:transaction_id, :nim, :subject_code, :transaction_date, :exam_start_time, :exam_end_time)",
            params! {
                "transaction_id" => &transaction_id,
                "nim" => nim,
                "subject_code" => &subject_code,
                "transaction_date" => &exam_date,
                "exam_start_time" => &exam_start_time,
                "exam_end_time" => &exam_end_time,
            },
        ).map_err(|e| format!("Failed to insert student schedule: {}", e))?;

        println!("Inserting transaction student for NIM: {}", nim);

        conn.exec_drop(
            r"INSERT INTO transaction_detail (transaction_id, nim, seat, answer_file, status_finalized, student_time_extension)
                VALUES (:transaction_id, :nim, :seat, :answer_file, :status_finalized, :student_time_extension)",
            params! {
                "transaction_id" => &transaction_id,
                "nim" => nim,
                "seat" => &seat_number,
                "answer_file" => &"",
                "status_finalized" => &"Not Finalized",
                "student_time_extension" => &0,
            },
        ).map_err(|e| format!("Failed to insert transaction student: {}", e))?;

        seat_number += 1;
    }

    conn.exec_drop(
        r"INSERT INTO room_transaction (transaction_id, transaction_date, room_number, room_capacity, transaction_start_time, transaction_end_time)
        VALUES (:transaction_id, :transaction_date, :room_number, :room_capacity, :transaction_start_time, :transaction_end_time)",
        params! {
            "transaction_id" => &transaction_id,
            "transaction_date" => &exam_date,
            "room_number" => &room_number,
            "room_capacity" => &room_capacity,
            "transaction_start_time" => &exam_start_time,
            "transaction_end_time" => &exam_end_time,
        },
    ).map_err(|e| format!("Failed to insert room transaction: {}", e))?;

    Ok(AllocationResult {
        mapped_students,
        unmapped_students,
    })
}

#[tauri::command]
async fn get_transactions_without_proctoring_assistant(mysql_pool: State<'_, mysql::Pool>) -> Result<Vec<TransactionHeader>, String> {
    println!("Starting to fetch transactions without proctoring assistant");

    let mut conn = match mysql_pool.get_conn() {
        Ok(conn) => conn,
        Err(e) => {
            println!("Failed to get connection: {}", e);
            return Err(format!("Failed to get connection: {}", e));
        }
    };

    println!("Connection established successfully");

    let result: Vec<TransactionHeader> = match conn.query_map(
        "SELECT transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant FROM transaction_header WHERE proctoring_assistant IS NULL OR proctoring_assistant = ''",
        |(transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant)| {
            TransactionHeader {
                transaction_id,
                transaction_date,
                subject_code,
                transaction_start_time,
                transaction_end_time,
                transaction_room,
                transaction_status,
                proctoring_assistant,
            }
        },
    ) {
        Ok(result) => result,
        Err(e) => {
            println!("Failed to execute query: {}", e);
            return Err(format!("Failed to execute query: {}", e));
        }
    };

    println!("Fetched {} transactions successfully", result.len());

    Ok(result)
}


#[tauri::command]
async fn get_transactions(mysql_pool: State<'_, mysql::Pool>) -> Result<Vec<TransactionHeader>, String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");
    let result: Vec<TransactionHeader> = conn.query_map(
        "SELECT transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant FROM transaction_header",
        |(transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant)| {
            TransactionHeader {
                transaction_id,
                transaction_date,
                subject_code,
                transaction_start_time,
                transaction_end_time,
                transaction_room,
                transaction_status,
                proctoring_assistant,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[tauri::command]
async fn get_transactions_for_assistant(
    mysql_pool: State<'_, mysql::Pool>,
    cur_user: State<'_, CurUserWeb>
) -> Result<Vec<TransactionHeader>, String> {
    let current_user = cur_user.user.lock().unwrap().clone();

    let user_initial = match current_user {
        Some(user) => user.initial,
        None => return Err("Current user not found".to_string()),
    };

    println!("Fetching transactions for assistant with initial: {}", user_initial);

    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");
    let query = format!(
        "SELECT transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant
        FROM transaction_header
        WHERE proctoring_assistant = '{}'",
        user_initial
    );

    println!("Executing query: {}", query);

    let result: Vec<TransactionHeader> = conn.query_map(
        query,
        |(transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant)| {
            TransactionHeader {
                transaction_id,
                transaction_date,
                subject_code,
                transaction_start_time,
                transaction_end_time,
                transaction_room,
                transaction_status,
                proctoring_assistant,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    println!("Fetched transactions: {:?}", result);

    Ok(result)
}



#[tauri::command]
async fn get_assistants(mysql_pool: State<'_, mysql::Pool>, generation: Option<String>) -> Result<Vec<User>, String> {
    println!("Starting to fetch assistants");

    let mut conn = match mysql_pool.get_conn() {
        Ok(conn) => conn,
        Err(e) => {
            println!("Failed to get connection: {}", e);
            return Err(format!("Failed to get connection: {}", e));
        }
    };

    println!("Connection established successfully");

    let mut query = "SELECT BNNUmber, Initial, Major, Name, NIM, Role FROM users WHERE Role IN ('Assistant', 'Exam Coordinator', 'Subject Development')".to_string();

    if let Some(ref gen) = generation {
        println!("Generation filter provided: {}", gen);
        query.push_str(" AND initial LIKE CONCAT('%', ?, '%')");
    }

    let stmt = match conn.prep(&query) {
        Ok(stmt) => stmt,
        Err(e) => {
            println!("Failed to prepare query: {}", e);
            return Err(format!("Failed to prepare query: {}", e));
        }
    };

    println!("Query prepared successfully: {}", query);

    let params = if let Some(gen) = generation {
        println!("Using generation parameter: {}", gen);
        vec![Value::from(gen)]
    } else {
        vec![]
    };

    let result: Vec<User> = match conn.exec_map(
        stmt,
        params,
        |(bn_number, initial, major, name, nim, role): (String, Option<String>, String, String, String, String)| {
            User {
                bn_number: Id::new(bn_number),
                initial,
                major,
                name,
                nim,
                role,
            }
        },
    ) {
        Ok(result) => result,
        Err(e) => {
            println!("Failed to execute query: {}", e);
            return Err(format!("Failed to execute query: {}", e));
        }
    };

    println!("Fetched {} assistants successfully", result.len());

    Ok(result)
}


#[tauri::command]
fn is_assistant_available(
    mysql_pool: State<Pool>,
    assistant_nim: String,
    exam_start: String,
    exam_end: String
) -> Result<bool, String> {
    println!("Checking availability for assistant: {}", assistant_nim);
    println!("Exam start time: {}", exam_start);
    println!("Exam end time: {}", exam_end);

    let mut conn = match mysql_pool.get_conn() {
        Ok(conn) => {
            println!("Successfully obtained a database connection.");
            conn
        },
        Err(e) => {
            println!("Failed to get connection: {}", e);
            return Err(format!("Failed to get connection: {}", e));
        }
    };

    let query = "SELECT nim, subject_code, exam_start_time, exam_end_time FROM student_schedule WHERE nim = :nim AND exam_start_time <= :exam_end AND exam_end_time >= :exam_start";
    println!("Executing query: {}", query);

    let result: Vec<StudentSchedule> = match conn.exec_map(
        query,
        params! {
            "nim" => assistant_nim.clone(),
            "exam_start" => exam_start.clone(),
            "exam_end" => exam_end.clone(),
        },
        |(nim, subject_code, transaction_date,  exam_start_time, exam_end_time)| {
            StudentSchedule {
                nim,
                subject_code,
                transaction_date,
                exam_start_time,
                exam_end_time,
            }
        },
    ) {
        Ok(result) => {
            println!("Query executed successfully. Found {} schedules.", result.len());
            result
        },
        Err(e) => {
            println!("Failed to execute query: {}", e);
            return Err(format!("Failed to execute query: {}", e));
        }
    };

    let is_available = result.is_empty();
    println!("Is assistant available: {}", is_available);

    Ok(is_available)
}

#[tauri::command]
fn allocate_assistant(
    mysql_pool: State<Pool>,
    transaction_id: &str,
    assistant_initial: &str,
    subject_code: &str,
    transaction_date: &str,
    exam_start_time: &str,
    exam_end_time: &str
) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let is_student: bool = conn.exec_first(
        "SELECT EXISTS(
            SELECT 1
            FROM student_schedule
            WHERE nim = :initial
              AND subject_code = :subject_code
              AND transaction_date = :transaction_date
              AND exam_start_time = :exam_start_time
              AND exam_end_time = :exam_end_time
        )",
        params! {
            "initial" => assistant_initial,
            "subject_code" => subject_code,
            "transaction_date" => transaction_date,
            "exam_start_time" => exam_start_time,
            "exam_end_time" => exam_end_time,
        }
    ).map_err(|e| format!("Failed to check if proctor is a student: {}", e))?
    .unwrap_or(false);

    if is_student {
        return Err("The proctor has been allocated for the exam as a student.".to_string());
    }

    let is_same_subject: bool = conn.exec_first(
        "SELECT EXISTS(
            SELECT 1
            FROM assistant_schedule
            WHERE initial = :initial
              AND subject_code = :subject_code
        )",
        params! {
            "initial" => assistant_initial,
            "subject_code" => subject_code,
        }
    ).map_err(|e| format!("Failed to check if proctor is allocated for the same subject: {}", e))?
    .unwrap_or(false);

    if is_same_subject {
        return Err("The proctor has been allocated for an exam with the same subject code.".to_string());
    }

    let is_clashing: bool = conn.exec_first(
        "SELECT EXISTS(
            SELECT 1
            FROM assistant_schedule
            WHERE initial = :initial
              AND transaction_date = :transaction_date
              AND ((exam_start_time <= :exam_end_time AND exam_end_time >= :exam_start_time)
              OR (exam_start_time <= :exam_end_time AND exam_end_time >= :exam_start_time))
        )",
        params! {
            "initial" => assistant_initial,
            "transaction_date" => transaction_date,
            "exam_start_time" => exam_start_time,
            "exam_end_time" => exam_end_time,
        }
    ).map_err(|e| format!("Failed to check for schedule clash: {}", e))?
    .unwrap_or(false);

    if is_clashing {
        return Err("The proctoring schedule clashes with another schedule.".to_string());
    }

    conn.exec_drop(
        "UPDATE transaction_header SET proctoring_assistant = :assistant_initial WHERE transaction_id = :transaction_id",
        params! {
            "assistant_initial" => assistant_initial,
            "transaction_id" => transaction_id,
        },
    ).map_err(|e| format!("Failed to update transaction header: {}", e))?;

    conn.exec_drop(
        "INSERT INTO assistant_schedule (initial, transaction_id, subject_code, transaction_date, exam_start_time, exam_end_time, workload)
        VALUES (:initial, :transaction_id, :subject_code, :transaction_date, :exam_start_time, :exam_end_time, :workload)",
        params! {
            "initial" => assistant_initial,
            "transaction_id" => transaction_id,
            "subject_code" => subject_code,
            "transaction_date" => transaction_date,
            "exam_start_time" => exam_start_time,
            "exam_end_time" => exam_end_time,
            "workload" => 1,
        },
    ).map_err(|e| format!("Failed to insert into assistant schedule: {}", e))?;

    Ok(())
}

#[derive(Debug, Serialize)]
struct AssistantSchedule {
    initial: String,
    transaction_id: String,
    subject_code: String,
    transaction_date: String,
    exam_start_time: String,
    exam_end_time: String,
    workload: i32,
}

#[derive(Debug, Serialize)]
struct Assistant {
    initial: String,
    role: String,
}

#[tauri::command]
async fn get_assistant_schedule(
    mysql_pool: State<'_, Pool>,
    date: String,
    generation: Option<String>,
    initial: Option<String>,
) -> Result<Vec<AssistantSchedule>, String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let mut query = "SELECT initial, transaction_id, subject_code, transaction_date, exam_start_time, exam_end_time, workload FROM assistant_schedule WHERE transaction_date = :date".to_string();

    if let Some(gen) = generation {
        query.push_str(&format!(" AND initial LIKE '{}%'", gen));
    }

    if let Some(init) = initial {
        query.push_str(&format!(" AND initial LIKE '{}%'", init));
    }

    let result: Vec<AssistantSchedule> = conn.exec_map(
        &query,
        params! { "date" => date },
        |(initial, transaction_id, subject_code, transaction_date, exam_start_time, exam_end_time, workload)| {
            AssistantSchedule {
                initial,
                transaction_id,
                subject_code,
                transaction_date,
                exam_start_time,
                exam_end_time,
                workload,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[derive(Debug, Serialize)]
struct Student {
    nim: String,
    name: String,
}

#[tauri::command]
async fn get_students(mysql_pool: State<'_, Pool>) -> Result<Vec<Student>, String> {
    let mut conn = mysql_pool.get_conn().expect("Failed to get connection.");

    let result: Vec<Student> = conn.query_map(
        "SELECT NIM, Name FROM users",
        |(nim, name)| Student { nim, name }
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[tauri::command]
async fn get_student_schedule(
    mysql_pool: State<'_, Pool>,
    date: String,
    nim: Option<String>,
) -> Result<Vec<StudentSchedule>, String> {
    let mut conn = mysql_pool.get_conn().expect("failed to get connection.");

    let mut query = "SELECT nim, subject_code, transaction_date, exam_start_time, exam_end_time FROM student_schedule WHERE transaction_date = :date".to_string();

    if let Some(student_nim) = nim {
        query.push_str(&format!(" AND nim LIKE '{}%'", student_nim));
    }

    let result: Vec<StudentSchedule> = conn.exec_map(
        &query,
        params! { "date" => date },
        |(nim, subject_code, transaction_date, exam_start_time, exam_end_time)| {
            StudentSchedule {
                nim,
                subject_code,
                transaction_date,
                exam_start_time,
                exam_end_time,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[derive(Debug, Serialize)]
struct RoomTransaction {
    transaction_id: String,
    transaction_date: String,
    room_number: i32,
    room_capacity: i32,
    transaction_start_time: String,
    transaction_end_time: String,
}

#[tauri::command]
async fn get_available_rooms(mysql_pool: State<'_, Pool>) -> Result<Vec<Room>, String> {
    let mut conn = mysql_pool.get_conn().expect("Failed to get connection.");

    let result: Vec<Room> = conn.query_map(
        "SELECT room_number, room_capacity, campus FROM room",
        |(room_number, room_capacity, campus)| {
            Room {
                room_number,
                room_capacity,
                campus,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[tauri::command]
async fn get_room_transactions(
    mysql_pool: State<'_, Pool>,
    date: String,
    room_numbers: Option<Vec<i32>>,
) -> Result<Vec<RoomTransaction>, String> {
    let mut conn = mysql_pool.get_conn().expect("Failed to get connection.");

    let mut query = "SELECT transaction_id, transaction_date, room_number, room_capacity, transaction_start_time, transaction_end_time FROM room_transaction WHERE transaction_date = :date".to_string();

    if let Some(rooms) = room_numbers {
        let rooms_str = rooms.iter().map(|n| n.to_string()).collect::<Vec<_>>().join(",");
        query.push_str(&format!(" AND room_number IN ({})", rooms_str));
    }

    let result: Vec<RoomTransaction> = conn.exec_map(
        &query,
        params! { "date" => date },
        |(transaction_id, transaction_date, room_number, room_capacity, transaction_start_time, transaction_end_time)| {
            RoomTransaction {
                transaction_id,
                transaction_date,
                room_number,
                room_capacity,
                transaction_start_time,
                transaction_end_time,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}


#[derive(Serialize, Deserialize)]
struct StudentDetail {
    nim: String,
    name: String,
    seat: i32,
    status_finalized: String,
    answer_file: Option<String>,
    student_time_extension: Option<i32>,
    offense: Option<String>,
    manual_upload: Option<String>,
}


#[derive(Serialize, Deserialize)]
struct TransactionDetail {
    header: TransactionHeader,
    student_details: Vec<StudentDetail>,
}


#[tauri::command]
async fn get_transaction_detail(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
) -> Result<TransactionHeader, String> {
    println!("Received request for transaction details with ID: {}", transaction_id);

    let mut conn = match mysql_pool.get_conn() {
        Ok(conn) => {
            println!("Successfully obtained a database connection.");
            conn
        }
        Err(e) => {
            let err_msg = format!("Failed to get connection: {}", e);
            println!("{}", err_msg);
            return Err(err_msg);
        }
    };

    let query_header = format!(
        "SELECT transaction_id, transaction_date, subject_code, transaction_start_time, transaction_end_time, transaction_room, transaction_status, proctoring_assistant
        FROM transaction_header WHERE transaction_id = '{}'",
        transaction_id
    );

    println!("Executing query: {}", query_header);

    let result: Option<(String, String, String, String, String, i32, String, Option<String>)> = match conn.query_first(query_header) {
        Ok(result) => {
            println!("Query executed successfully. Result: {:?}", result);
            result
        }
        Err(e) => {
            let err_msg = format!("Failed to execute query: {}", e);
            println!("{}", err_msg);
            return Err(err_msg);
        }
    };

    match result {
        Some((
            transaction_id,
            transaction_date,
            subject_code,
            transaction_start_time,
            transaction_end_time,
            transaction_room,
            transaction_status,
            proctoring_assistant
        )) => {
            println!("Transaction found: {:?}", (
                &transaction_id,
                &transaction_date,
                &subject_code,
                &transaction_start_time,
                &transaction_end_time,
                &transaction_room,
                &transaction_status,
                &proctoring_assistant
            ));
            Ok(TransactionHeader {
                transaction_id,
                transaction_date,
                subject_code,
                transaction_start_time,
                transaction_end_time,
                transaction_room,
                transaction_status,
                proctoring_assistant,
            })
        }
        None => {
            let err_msg = "Transaction not found".to_string();
            println!("{}", err_msg);
            Err(err_msg)
        }
    }
}

#[tauri::command]
async fn get_student_transactions(
    mysql_pool: State<'_, Pool>,
    cur_user: State<'_, CurUserWeb>
) -> Result<Vec<StudentTransaction>, String> {

    let current_user = cur_user.user.lock().unwrap().clone();

    let user_nim = match current_user {
        Some(user) => user.nim,
        None => return Err("Current user not found".to_string()),
    };

    println!("Fetching transactions for student with NIM: {}", user_nim);

    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = format!(
        "SELECT td.transaction_id, ss.subject_code, ss.transaction_date, ss.exam_start_time, ss.exam_end_time, td.seat, rt.room_number
        FROM student_schedule ss
        JOIN transaction_detail td ON ss.nim = td.nim
        JOIN room_transaction rt ON td.transaction_id = rt.transaction_id
        WHERE ss.nim = '{}'",
        user_nim
    );

    println!("Executing query: {}", query);

    let result: Vec<StudentTransaction> = conn.query_map(
        query,
        |(transaction_id, subject_code, transaction_date, exam_start_time, exam_end_time, seat, room_number): (String, String, String, String, String, String, String)| {
            StudentTransaction {
                transaction_id,
                subject_code,
                transaction_date: transaction_date,
                exam_start_time: exam_start_time,
                exam_end_time: exam_end_time,
                seat: seat.parse::<i32>().unwrap_or(0),
                room_number: room_number.parse::<i32>().unwrap_or(0),
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    for transaction in &result {
        println!("{:?}", transaction);
    }

    println!("Fetched transactions: {:?}", result);

    Ok(result)
}


#[derive(Serialize, Debug, Deserialize, Clone)]
pub struct StudentTransaction {
    transaction_id: String,
    subject_code: String,
    transaction_date: String,
    exam_start_time: String,
    exam_end_time: String,
    seat: i32,
    room_number: i32,
}

#[tauri::command]
async fn get_exam_case(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
    nim: String,
) -> Result<Vec<u8>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    let query = "SELECT exam_case FROM student_transaction WHERE transaction_id = :transaction_id AND nim = :nim";
    let result: Option<Vec<u8>> = conn.exec_first(query, params! {
        "transaction_id" => transaction_id,
        "nim" => nim,
    }).map_err(|e| format!("Failed to execute query: {}", e))?;

    match result {
        Some(exam_case) => Ok(exam_case),
        None => Err("Exam case not found".to_string()),
    }
}

#[tauri::command]
async fn upload_student_answer(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
    nim: String,
    answer_file: Vec<u8>,
) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    conn.exec_drop(
        "UPDATE student_transaction SET answer_file = :answer_file WHERE transaction_id = :transaction_id AND nim = :nim",
        params! {
            "answer_file" => answer_file,
            "transaction_id" => transaction_id,
            "nim" => nim,
        },
    ).map_err(|e| format!("Failed to upload answer: {}", e))?;

    Ok(())
}

#[tauri::command]
async fn finalize_student_answer(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
    nim: String,
) -> Result<(), String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;
    conn.exec_drop(
        "UPDATE student_transaction SET status_finalized = TRUE WHERE transaction_id = :transaction_id AND nim = :nim",
        params! {
            "transaction_id" => transaction_id,
            "nim" => nim,
        },
    ).map_err(|e| format!("Failed to finalize answer: {}", e))?;

    Ok(())
}

#[tauri::command]
async fn setcurrenttransaction(transaction:TransactionHeader,current_transaction: State<'_, CurTranWeb>)->Result<(),()>{
    current_transaction.transaction.lock().unwrap().replace(transaction);
   return Ok(())
}

#[tauri::command]
    fn get_current_transaction(current_transaction: State<CurTranWeb>) -> Option<TransactionHeader>{
        return current_transaction.transaction.lock().unwrap().clone();
    }

#[tauri::command]
async fn setcurrentreport(report:Report,current_report: State<'_, CurRepWeb>)->Result<(),()>{
    current_report.report.lock().unwrap().replace(report);
   return Ok(())
}

#[tauri::command]
    fn get_current_report(current_report: State<CurRepWeb>) -> Option<Report>{
        return current_report.report.lock().unwrap().clone();
    }


#[derive(Serialize, Deserialize)]
pub struct SeatMapping {
    seat: i32,
    nim: String,
}

#[derive(Serialize, Deserialize, Debug)]
pub struct FilterCriteria {
    date: Option<String>,
    room: Option<i32>,
    proctoring_assistant: Option<String>,
    subject_name: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct Report {
    report_id: String,
    transaction_id: String,
    transaction_date: String,
    transaction_room: i32,
    nim: String,
    name: String,
    seat: String,
    evidence: Vec<u8>,  // Binary data
    notes: String,
    proctoring_assistant: String,
}

#[tauri::command]
async fn get_report_transactions(mysql_pool: State<'_, Pool>) -> Result<Vec<Report>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;

    let result: Vec<Report> = conn.query_map(
        "SELECT report_id, transaction_id, transaction_date, transaction_room, nim, name, seat, evidence, notes, proctoring_assistant FROM report",
        |(report_id, transaction_id, transaction_date, transaction_room, nim, name, seat, evidence, notes, proctoring_assistant)| {
            Report {
                report_id,
                transaction_id,
                transaction_date,
                transaction_room,
                nim,
                name,
                seat,
                evidence,
                notes,
                proctoring_assistant,
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}

#[tauri::command]
async fn download_transaction_case(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
) -> Result<Vec<u8>, String> {
    let mut conn = mysql_pool
        .get_conn()
        .map_err(|e| format!("Failed to acquire database connection: {}", e))?;

    let case_data: Vec<u8> = conn.exec_first(
        "SELECT case_file FROM transaction_case WHERE transaction_id = :transaction_id",
        params! {
            "transaction_id" => &transaction_id,
        },
    )
    .map_err(|e| format!("Failed to fetch transaction case: {}", e))?
    .ok_or("Case not found".to_string())?;

    Ok(case_data)
}

#[tauri::command]
async fn get_student_details(
    mysql_pool: State<'_, Pool>,
    transaction_id: String,
) -> Result<Vec<StudentDetail>, String> {
    let mut conn = mysql_pool.get_conn().map_err(|e| format!("Failed to get connection: {}", e))?;

    let query = format!(
        "SELECT nim, name, seat, status_finalized, student_time_extension, offense, answer_file
         FROM student_schedule
         WHERE transaction_id = '{}'",
        transaction_id
    );

    let result: Vec<StudentDetail> = conn.query_map(
        query,
        |(nim, name, seat, status_finalized, student_time_extension, offense, answer_file, manual_upload)| {
            StudentDetail {
                nim,
                name,
                seat,
                status_finalized,
                student_time_extension,
                offense,
                answer_file,
                manual_upload
            }
        },
    ).map_err(|e| format!("Failed to execute query: {}", e))?;

    Ok(result)
}


fn main() {
    let MySqlConfig = MySqlConfig::new(
        "root".to_string(),
        "".to_string(),
        "localhost".to_string(),
        "tpadesktop".to_string()
    );
    let MySqlUrl = MySqlConfig.format_url();
    let pool = Pool::new(&*MySqlUrl).expect("Failed getting pool");
    let cur_user = CurUserWeb{
        user: Mutex::new(None)
    };
    let current_transaction = CurTranWeb{
        transaction: Mutex::new(None)
    };
    let current_report = CurRepWeb{
        report: Mutex::new(None)
    };
    tauri::Builder::default()
        .manage(pool)
        .manage(cur_user)
        .manage(current_transaction)
        .manage(current_report)
        .manage(RedisState::new("redis://127.0.0.1/"))
        .invoke_handler(tauri::generate_handler![login,
            get_current_report,
            setcurrentreport,
            get_current_user,
            get_current_transaction,
            setcurrenttransaction,
            get_all_user,
            insert_all_data,
            insert_all_data_subject,
            logout,
            login,
            change_password,
            check_change_password,
            get_all_subject,
            get_class_by_subject_code,
            get_all_room,
            insert_all_data_room,
            get_all_users,
            edit_user_role,
            search_users,
            filter_users_by_role,
            fetch_subjects_from_database,
            search_subjects_in_database,
            get_all_enrollment,
            insert_all_data_enrollment,
            get_class_by_subject_code,
            fetch_subjects,
            fetch_classes,
            fetch_rooms,
            verif_password,
            allocate_students,
            get_transactions_without_proctoring_assistant,
            get_assistants,
            is_assistant_available,
            allocate_assistant,
            get_transactions,
            get_transactions_for_assistant,
            get_assistant_schedule,
            get_student_schedule,
            get_students,
            get_room_transactions,
            get_available_rooms,
            get_transaction_detail,
            get_student_transactions,
            get_exam_case,
            upload_student_answer,
            finalize_student_answer,
            get_report_transactions,
            download_transaction_case
             ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
    }

