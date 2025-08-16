import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/tauri';
import { NavBarComponent } from '../components/NavBarComponent';

export default function ReportManagement() {
    const [reports, setReports] = useState<Report[]>([]);
    const [filters, setFilters] = useState({
        date: '',
        room: '',
        proctoringAssistant: '',
        nim: ''
    });
    const navigate = useNavigate();

    useEffect(() => {
        const fetchReports = async () => {
            try {
                const data: Report[] = await invoke('get_report_transactions');
                setReports(data);
            } catch (error) {
                console.error('Failed to fetch reports:', error);
            }
        };

        fetchReports();
    }, []);

    const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFilters((prevFilters) => ({
            ...prevFilters,
            [name]: value,
        }));
    };

    const handleRowClick = (report: Report) => {
        navigate(`/report_detail/${report}`);
        invoke('setcurrentreport', {"report": report})
    };

    const applyFilters = (report: Report) => {
        const { date, room, proctoringAssistant, nim } = filters;
        return (
            (date === "" || report.transaction_date === date) &&
            (room === "" || report.transaction_room.toString() === room) &&
            (nim === "" || report.nim === nim) &&
            (proctoringAssistant === "" || report.proctoring_assistant === proctoringAssistant)
        );
    };

    const filteredReports = reports.filter(applyFilters);

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="bg-purple-400 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
                <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Report Management</h1>
                <div className="mb-4 flex justify-between">
                    <input
                        type="date"
                        name="date"
                        value={filters.date}
                        onChange={handleFilterChange}
                        className="border border-gray-300 rounded-md p-2"
                        placeholder="Filter by Date"
                    />
                    <input
                        type="text"
                        name="room"
                        value={filters.room}
                        onChange={handleFilterChange}
                        className="border border-gray-300 rounded-md p-2"
                        placeholder="Filter by Room"
                    />
                    <input
                        type="text"
                        name="proctoringAssistant"
                        value={filters.proctoringAssistant}
                        onChange={handleFilterChange}
                        className="border border-gray-300 rounded-md p-2"
                        placeholder="Filter by Proctoring Assistant"
                    />
                    <input
                        type="text"
                        name="subjectName"
                        value={filters.nim}
                        onChange={handleFilterChange}
                        className="border border-gray-300 rounded-md p-2"
                        placeholder="Filter by NIM"
                    />
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full bg-purple-400">
                        <thead>
                            <tr>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Transaction ID</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">NIM</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Name</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Room</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Seat</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Proctoring Assistant</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredReports.map((report) => (
                                <tr
                                    key={report.report_id}
                                    onClick={() => handleRowClick(report)}
                                    className="cursor-pointer"
                                >
                                    <td className="border px-4 py-2">{report.transaction_id}</td>
                                    <td className="border px-4 py-2">{report.nim}</td>
                                    <td className="border px-4 py-2">{report.name}</td>
                                    <td className="border px-4 py-2">{report.transaction_room}</td>
                                    <td className="border px-4 py-2">{report.seat}</td>
                                    <td className="border px-4 py-2">{report.proctoring_assistant}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
