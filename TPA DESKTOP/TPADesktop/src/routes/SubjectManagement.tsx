import { ChangeEvent, useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api/tauri";


export default function SubjectManagement(){
    const [subjects, setSubjects] = useState<Subject[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>('');

  useEffect(() => {
    fetchSubjects();
  }, []);

  const fetchSubjects = async () => {
    try {
      const result = await invoke<Subject[]>('get_all_subject');
      setSubjects(result);
    } catch (error) {
      console.error("Failed to fetch subjects:", error);
    }
  };

  const handleSearch = async () => {
    try {
      const result = await invoke<Subject[]>('search_subjects_in_database', { keyword: searchTerm });
      setSubjects(result);
    } catch (error) {
      console.error("Failed to search subjects:", error);
    }
  };

    return(
        <div className="bg-purple-950 w-screen h-screen">
            <NavBarComponent/>
            <div className="p-4">
      <div className="mb-4 flex justify-between">
        <input
          type="text"
          value={searchTerm}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
          placeholder="Search by subject name or code"
          className="border p-2"
        />
        <button onClick={handleSearch} className="bg-purple-900 text-white p-2">Search</button>
      </div>
      <table className="min-w-full bg-purple-400">
        <thead>
          <tr>
            <th className="py-2">Subject Code</th>
            <th className="py-2">Subject Name</th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject, index) => (
            <tr key={index}>
              <td className="border px-4 py-2">{subject.subject_code}</td>
              <td className="border px-4 py-2">{subject.subject_name}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
        </div>
    )
}
