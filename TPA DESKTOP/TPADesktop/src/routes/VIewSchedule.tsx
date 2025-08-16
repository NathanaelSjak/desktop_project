import React, { useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api";
import { parseISO, isBefore } from 'date-fns';
import { useNavigate } from "react-router-dom";

interface ProctoringSchedule {
  transaction_id: number;
  transaction_date: string;
  subject_code: string;
  subject_name: string;
  transaction_start_time: string;
  transaction_end_time: string;
  transaction_room: string;
  proctoring_assistant: string;
}

export default function ViewSchedule(){
  const [schedules, setSchedules] = useState<ProctoringSchedule[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [filters, setFilters] = useState({
    date: "",
    room: "",
    subjectCode: "",
    startTime: "",
    proctoringAssistant: ""
  });
  const navigate = useNavigate();

  useEffect(() => {
    fetchProctoringSchedules();
  }, []);

  const fetchProctoringSchedules = async () => {
    try {
      const fetchedSchedules: ProctoringSchedule[] = await invoke('get_transactions');
      setSchedules(fetchedSchedules);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
  };

  const isPastDate = (dateString: string) => {
    const date = parseISO(dateString);
    const now = new Date();
    return isBefore(date, now);
  };

  const handleRowClick = (transaction_id: ProctoringSchedule) => {
    navigate(`/transaction_detail/${transaction_id}`);
    invoke('setcurrenttransaction', {"transaction": transaction_id})
};

  const applyFilters = (schedule: ProctoringSchedule) => {
    const { date, room, subjectCode, startTime, proctoringAssistant } = filters;
    return (
      (date === "" || schedule.transaction_date === date) &&
      (room === "" || schedule.transaction_room === room) &&
      (subjectCode === "" || schedule.subject_code.toUpperCase() === subjectCode.toUpperCase()) &&
      (startTime === "" || schedule.transaction_start_time === startTime) &&
      (proctoringAssistant === "" || schedule.proctoring_assistant === proctoringAssistant)
    );
  };

  const filteredSchedules = schedules.filter(applyFilters);

  return (
    <div className="bg-purple-950 min-h-screen flex flex-col">
      <NavBarComponent />
      <div className="flex-grow p-6">
        <div className="bg-purple-200 rounded-lg shadow-lg p-4">
          <h2 className="text-2xl font-bold mb-4 text-purple-800">Exam Schedules</h2>
          <div className="flex flex-wrap mb-4">
            <input
              type="date"
              value={filters.date}
              onChange={(e) => setFilters({ ...filters, date: e.target.value })}
              className="mr-4 mb-2"
            />
            <input
              type="text"
              placeholder="Room"
              value={filters.room}
              onChange={(e) => setFilters({ ...filters, room: e.target.value })}
              className="mr-4 mb-2"
            />
            <input
              type="text"
              placeholder="Subject Code"
              value={filters.subjectCode}
              onChange={(e) => setFilters({ ...filters, subjectCode: e.target.value })}
              className="mr-4 mb-2"
            />
            <input
              type="time"
              value={filters.startTime}
              onChange={(e) => setFilters({ ...filters, startTime: e.target.value })}
              className="mr-4 mb-2"
            />
            <input
              type="text"
              placeholder="Proctoring Assistant"
              value={filters.proctoringAssistant}
              onChange={(e) => setFilters({ ...filters, proctoringAssistant: e.target.value })}
              className="mr-4 mb-2"
            />
          </div>
          {filteredSchedules.length === 0 ? (
            <p className="text-gray-500">No exams available</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full bg-purple-400">
                <thead>
                  <tr>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Transaction ID</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Date</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Subject Code</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Subject Name</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Start Time</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">End Time</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Room</th>
                    <th className="py-2 px-4 border-b-2 border-purple-300">Proctoring Assistant</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSchedules.map(transaction => (
                    <tr
                    key={transaction.transaction_id}
                    className={isPastDate(transaction.transaction_date) ? 'bg-green-600' : 'bg-red-600'}
                    onClick={() => handleRowClick(transaction)}
                    >
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_id}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_date}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.subject_code}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.subject_name}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_start_time}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_end_time}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_room}</td>
                      <td className="py-2 px-4 border-b border-purple-200">{transaction.proctoring_assistant}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
