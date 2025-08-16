fn main() {
    cynic_codegen::register_schema("users")
    .from_sdl_file("schemas/users.graphql")
    .unwrap()
    .as_default()
    .unwrap();

    tauri_build::build()
}
