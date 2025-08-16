import { ChangeEvent, useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api/tauri";

export default function UserManagement(){
        const [users, setUsers] = useState<User[]>([]);
        const [searchTerm, setSearchTerm] = useState<string>('');
        const [filterRole, setFilterRole] = useState<string>('');

        useEffect(() => {
          fetchUsers();
        }, []);

        const fetchUsers = async () => {
          try {
            const result = await invoke<User[]>('get_all_users');
            setUsers(result);
          } catch (error) {
            console.error("Failed to fetch users:", error);
          }
        };

        const handleSearch = async () => {
          try {
            const result = await invoke<User[]>('search_users', { keyword: searchTerm });
            setUsers(result);
          } catch (error) {
            console.error("Failed to search users:", error);
          }
        };

        const handleFilter = async (role: string) => {
          try {
            setFilterRole(role);
            const result = await invoke<User[]>('filter_users_by_role', { role });
            setUsers(result);
          } catch (error) {
            console.error("Failed to filter users:", error);
          }
        };

        const handleRoleChange = async (nim: string, newRole: string) => {
          try {
            await invoke('edit_user_role', { nim, newRole });
            fetchUsers();
          } catch (error) {
            console.error("Failed to change user role:", error);
          }
        };



        return(
            <div className="bg-purple-950 w-70% h-screen">
                <NavBarComponent/>
                <div className="p-4">
                <div className="mb-4 flex justify-between">
                    <input
                    type="text"
                    value={searchTerm}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                    placeholder="Search by name/initial/NIM"
                    className="border p-2"
                    />
                    <button onClick={handleSearch} className="bg-purple-900 text-white p-2">Search</button>
                </div>
                <div className="mb-4">
                    <select
                    value={filterRole}
                    onChange={(e: ChangeEvent<HTMLSelectElement>) => handleFilter(e.target.value)}
                    className="border p-2 bg-purple-900"
                    >
                    <option value="">All Roles</option>
                    <option value="student">Student</option>
                    <option value="assistant">Assistant</option>
                    </select>
                </div>
                <table className="min-w-full bg-purple-400">
                    <thead>
                    <tr>
                        <th className="py-2">BN Number</th>
                        <th className="py-2">Name</th>
                        <th className="py-2">Role</th>
                        <th className="py-2">Initial</th>
                        <th className="py-2">NIM</th>
                        <th className="py-2">Major</th>
                        <th className="py-2">Actions</th>
                    </tr>
                    </thead>
                    <tbody>
                    {users.map((user) => (
                        <tr key={user.nim}>
                        <td className="border px-4 py-2">{user.bn_number}</td>
                        <td className="border px-4 py-2">{user.name}</td>
                        <td className="border px-4 py-2">{user.role}</td>
                        <td className="border px-4 py-2">{user.initial}</td>
                        <td className="border px-4 py-2">{user.nim}</td>
                        <td className="border px-4 py-2">{user.major}</td>
                        <td className="border px-4 py-2">
                            <select
                            value={user.role}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => handleRoleChange(user.nim, e.target.value)}
                            className="border p-1"
                            >
                            <option value="student">Student</option>
                            <option value="assistant">Assistant</option>
                            <option value="assistant">Exam Coordinator</option>
                            <option value="assistant">Subject Development</option>
                            </select>
                        </td>
                        </tr>
                    ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
