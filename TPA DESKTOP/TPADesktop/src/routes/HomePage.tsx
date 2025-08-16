import { useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api";
import { parseISO, isBefore } from 'date-fns';
import { useNavigate } from "react-router-dom";

interface UserWeb {
    initial: string;
}

export default function HomePage() {
    const navigate = useNavigate();
    const [userInitial, setUserInitial] = useState<string | null>(null);
    const [transactions, setTransactions] = useState<Transaction[]>([]);

    useEffect(() => {
        const fetchCurrentUser = async () => {
            try {
                const user: UserWeb = await invoke('get_current_user');
                setUserInitial(user.initial);
                console.log('Fetched current user:', user);
            } catch (error) {
                console.error("Failed to fetch current user:", error);
            }
        };
        fetchCurrentUser();
    }, []);

    useEffect(() => {
        const fetchTransactions = async () => {
            if (userInitial) {
                try {
                    const data: Transaction[] = await invoke('get_transactions_for_assistant');
                    console.log('Fetched transactions:', data);
                    setTransactions(data);
                } catch (error) {
                    console.error("Failed to fetch transactions:", error);
                }
            }
        };
        fetchTransactions();
    }, [userInitial]);

    const isPastDate = (dateString: string) => {
        const date = parseISO(dateString);
        const now = new Date();
        return isBefore(date, now);
    };

    const handleRowClick = (transaction_id: Transaction) => {
        navigate(`/transaction_detail/${transaction_id}`);
        invoke('setcurrenttransaction', {"transaction": transaction_id})
    };

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col">
            <NavBarComponent />
            <div className="flex-grow p-6">
                <div className="bg-purple-200 rounded-lg shadow-lg p-4">
                    <h2 className="text-2xl font-bold mb-4 text-purple-800">Proctoring Schedules</h2>
                    {transactions.length === 0 ? (
                        <p className="text-gray-500">No proctoring schedules available</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="min-w-full bg-purple-400">
                                <thead>
                                    <tr>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">Transaction ID</th>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">Date</th>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">Subject Code</th>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">Start Time</th>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">End Time</th>
                                        <th className="py-2 px-4 border-b-2 border-purple-300">Room</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transactions.map(transaction => (
                                        <tr
                                            key={transaction.transaction_id}
                                            className={isPastDate(transaction.transaction_date) ? 'bg-green-600' : 'bg-red-600'}
                                            onClick={() => handleRowClick(transaction)}
                                        >
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_id}</td>
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_date}</td>
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.subject_code}</td>
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_start_time}</td>
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_end_time}</td>
                                            <td className="py-2 px-4 border-b border-purple-200">{transaction.transaction_room}</td>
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
