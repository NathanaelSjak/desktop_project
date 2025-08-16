import { useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api/tauri";

export default function AllocateStudents() {
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [selectedSubject, setSelectedSubject] = useState<string>('');
    const [selectedSubjectName, setSelectedSubjectName] = useState<string>('');
    const [classes, setClasses] = useState<Class[]>([]);
    const [selectedClasses, setSelectedClasses] = useState<string[]>([]);
    const [rooms, setRooms] = useState<Room[]>([]);
    const [selectedRoom, setSelectedRoom] = useState<string>('');
    const [examDate, setExamDate] = useState<string>('');
    const [examStartTime, setExamStartTime] = useState<string>('');
    const [examEndTime, setExamEndTime] = useState<string>('');
    const [message, setMessage] = useState<string>('');
    const [transactionId, setTransactionId] = useState<string>('');

    useEffect(() => {
      async function fetchData() {
        try {
          const subjects: Subject[] = await invoke('fetch_subjects');
          setSubjects(subjects);
        } catch (error) {
          setMessage(`Failed to fetch subjects: ${error}`);
        }
      }
      fetchData();
    }, []);

    useEffect(() => {
      if (selectedSubject) {
        async function fetchClasses() {
          try {
            console.log(`Fetching classes for subject_code: ${selectedSubject}`);
            const classes: Class[] = await invoke('fetch_classes', { subjectCode: selectedSubject });
            console.log('Fetched classes:', classes);
            setClasses(classes);
          } catch (error) {
            console.error('Failed to fetch classes:', error);
            setMessage(`Failed to fetch classes: ${error}`);
          }
        }
        fetchClasses();
      }
    }, [selectedSubject]);

    useEffect(() => {
      async function fetchRooms() {
        try {
          const rooms: Room[] = await invoke('fetch_rooms');
          setRooms(rooms);
        } catch (error) {
          setMessage(`Failed to fetch rooms: ${error}`);
        }
      }
      fetchRooms();
    }, []);

    const handleSubmit = async () => {
      try {
        const response: AllocationResult = await invoke('allocate_students', {
            transactionId: transactionId,
            subjectCode: selectedSubject,
            subjectName: selectedSubjectName,
            classCodes: selectedClasses,
            examDate: examDate,
            examStartTime: examStartTime,
            examEndTime: examEndTime,
            roomNumber: selectedRoom,
        });

    const successMessage = `Successfully mapped students: ${response.mapped_students.length}\n`;
    const failureMessage = `Failed to map students: ${response.unmapped_students.length}\n`;
    const detailedFailures = response.unmapped_students.map(
      (student) => {
        const { nim, name, reason } = student;
        return `NIM: ${nim ?? 'N/A'}, Name: ${name ?? 'N/A'}, Reason: ${reason ?? 'N/A'}\n`;
      }
    ).join('');

    setMessage(successMessage + failureMessage + detailedFailures);
  } catch (error) {
    setMessage(`Allocation failed: ${error}`);
  }
};

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center justify-center">
          <NavBarComponent />
          <div className="bg-purple-200 p-8 rounded-lg shadow-md w-full max-w-md m-10">
            <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Allocate Students</h1>

            <div className="mb-4">
              <label className="block mb-1 text-sm font-medium text-gray-800">Subject:</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
              >
                <option value="">Select Subject</option>
                {subjects.map((subject) => (
                  <option key={subject.subject_code} value={subject.subject_code}>
                    {subject.subject_name}
                  </option>
                ))}
              </select>
            </div>

            {selectedSubject && (
              <div className="mb-4">
                <label className="block mb-1 text-sm font-medium text-gray-800">Classes:</label>
                <select
                  multiple
                  value={selectedClasses}
                  onChange={(e) =>
                    setSelectedClasses(Array.from(e.target.selectedOptions, (option) => option.value))
                  }
                  className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
                >
                  {classes.map((cls, index) => (
                    <option key={`${cls.class_code}-${index}`} value={cls.class_code}>
                      {cls.class_code}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="mb-4">
              <label className="block mb-1 text-sm font-medium text-gray-800">Room:</label>
              <select
                value={selectedRoom}
                onChange={(e) => setSelectedRoom(e.target.value)}
                className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
              >
                <option value="">Select Room</option>
                {rooms.map((room, index) => (
                  <option key={`${room.room_number}-${index}`} value={room.room_number}>
                    {room.room_number} - Capacity: {room.room_capacity}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="block mb-1 text-sm font-medium text-gray-800">Date:</label>
              <input
                type="date"
                onChange={(e) => setExamDate(e.target.value)}
                value={examDate}
                className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
              />
            </div>

            <div className="mb-4">
              <label className="block mb-1 text-sm font-medium text-gray-800">Start Time:</label>
              <select
                onChange={(e) => setExamStartTime(e.target.value)}
                value={examStartTime}
                className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
              >
                <option value="07:20">07:20-09:00</option>
                <option value="09:20">09:20-11:00</option>
                <option value="11:20">11:20-13:00</option>
                <option value="13:20">13:20-15:00</option>
                <option value="15:20">15:20-17:00</option>
                <option value="17:20">17:20-19:00</option>
              </select>
            </div>

            <div className="mb-4">
              <label className="block mb-1 text-sm font-medium text-gray-800">End Time:</label>
              <select
                onChange={(e) => setExamEndTime(e.target.value)}
                value={examEndTime}
                className="border border-gray-300 rounded-md p-2 w-full focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
              >
                <option value="09:00">09:00</option>
                <option value="11:00">11:00</option>
                <option value="13:00">13:00</option>
                <option value="15:00">15:00</option>
                <option value="17:00">17:00</option>
                <option value="19:00">19:00</option>
              </select>
            </div>

            <button
              onClick={handleSubmit}
              className="bg-purple-300 py-2 px-4 rounded-md hover:bg-purple-800 focus:outline-none focus:ring-2 focus:ring-purple-500 text-gray-800"
            >
              Submit
            </button>

            {message && (
              <div className="mt-4">
                <h2 className="text-xl font-bold text-gray-800" >Result</h2>
                <pre className="bg-gray-100 p-4 rounded-md text-gray-800">{message}</pre>
              </div>
            )}
          </div>
        </div>
      )
}
