import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { invoke } from "@tauri-apps/api";
import { NavBarComponent } from "../components/NavBarComponent";

interface StudentDetail {
    nim: string;
    name: string;
    seat: string;
    status_finalized: string;
    student_time_extension: string;
    offense: string;
    answer_file: string;
}

interface SeatMapping {
    seat: string;
    nim: string;
    name: string;
}

export default function TransactionDetail() {
    const { transactionId } = useParams<{ transactionId: string }>();
    const [transaction, setTransaction] = useState<Transaction | null>(null);
    const [viewOption, setViewOption] = useState<'seatMapping' | 'studentDetails'>('seatMapping');
    const [studentDetails, setStudentDetails] = useState<StudentDetail[]>([]);
    const [seatMappings, setSeatMappings] = useState<SeatMapping[]>([]);
    const navigate = useNavigate();

    useEffect(() => {
        invoke('get_current_transaction').then((result)=>{
            setTransaction(result as Transaction)
            console.log(result)
        })
    }, []);
    if (!transaction) {
        return <div>Loading...</div>;
    }

    const handleDownloadCase = async () => {
        try {
            const caseData = await invoke<Uint8Array>('download_transaction_case', { transactionId });
            const blob = new Blob([caseData], { type: 'application/octet-stream' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${transaction?.subject_code}_case.zip`;
            a.click();
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Failed to download transaction case:', error);
        }
    };

    const isOngoing = (startTime: string, endTime: string) => {
        const currentTime = new Date();
        const start = new Date(`${transaction?.transaction_date}T${startTime}`);
        const end = new Date(`${transaction?.transaction_date}T${endTime}`);
        return currentTime >= start && currentTime <= end;
    };

    if (!transaction) {
        return <div>Loading...</div>;
    }

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="bg-purple-400 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
                <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Transaction Detail</h1>
                <div className="mb-4">
                    <h2 className="text-xl font-semibold mb-2">Transaction Header</h2>
                    <table className="table-auto w-full">
                        <tbody>
                            <tr>
                                <td className="border px-4 py-2">Transaction ID</td>
                                <td className="border px-4 py-2">{transaction.transaction_id}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Date</td>
                                <td className="border px-4 py-2">{transaction.transaction_date}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Subject Code</td>
                                <td className="border px-4 py-2">{transaction.subject_code}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Start Time</td>
                                <td className="border px-4 py-2">{transaction.transaction_start_time}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">End Time</td>
                                <td className="border px-4 py-2">{transaction.transaction_end_time}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Room</td>
                                <td className="border px-4 py-2">{transaction.transaction_room}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Status</td>
                                <td className="border px-4 py-2">{transaction.transaction_status}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Proctoring Assistant</td>
                                <td className="border px-4 py-2">{transaction.proctoring_assistant}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                {isOngoing(transaction.transaction_start_time, transaction.transaction_end_time) && (
                    <div className="mb-4">
                        <h2 className="text-xl font-semibold mb-2">Download Transaction Case</h2>
                        <p className="mb-2">You can download the transaction case using the button below:</p>
                        <button
                            className="px-4 py-2 bg-green-500 text-white rounded"
                            onClick={handleDownloadCase}
                        >
                            Download Case
                        </button>
                    </div>
                )}
                <div className="mb-4">
                    <button
                        className={`px-4 py-2 rounded mr-2 ${viewOption === 'seatMapping' ? 'bg-blue-500 text-white' : 'bg-gray-300'}`}
                        onClick={() => setViewOption('seatMapping')}
                    >
                        Seat Mapping
                    </button>
                    <button
                        className={`px-4 py-2 rounded ${viewOption === 'studentDetails' ? 'bg-blue-500 text-white' : 'bg-gray-300'}`}
                        onClick={() => setViewOption('studentDetails')}
                    >
                        Student Details
                    </button>
                </div>
                {viewOption === 'seatMapping' && (
                    <div className="mb-4">
                        <h2 className="text-xl font-semibold mb-2">Seat Mapping</h2>
                        <table className="table-auto w-full">
                            <thead>
                                <tr>
                                    <th className="border px-4 py-2">Seat</th>
                                    <th className="border px-4 py-2">NIM</th>
                                    <th className="border px-4 py-2">Name</th>
                                </tr>
                            </thead>
                            <tbody>
                                {seatMappings.map((mapping, index) => (
                                    <tr key={index}>
                                        <td className="border px-4 py-2">{mapping.seat}</td>
                                        <td className="border px-4 py-2">{mapping.nim}</td>
                                        <td className="border px-4 py-2">{mapping.name}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {viewOption === 'studentDetails' && (
                    <div className="mb-4">
                        <h2 className="text-xl font-semibold mb-2">Student Details</h2>
                        <table className="table-auto w-full">
                            <thead>
                                <tr>
                                    <th className="border px-4 py-2">No.</th>
                                    <th className="border px-4 py-2">Student NIM</th>
                                    <th className="border px-4 py-2">Student Name</th>
                                    <th className="border px-4 py-2">Student Seat</th>
                                    <th className="border px-4 py-2">Submission Status</th>
                                    <th className="border px-4 py-2">Time Extension</th>
                                    <th className="border px-4 py-2">Offense</th>
                                    <th className="border px-4 py-2">Manual Upload</th>
                                    <th className="border px-4 py-2">Download Answer</th>
                                </tr>
                            </thead>
                            <tbody>
                                {studentDetails.map((student, index) => (
                                    <tr key={student.nim}>
                                        <td className="border px-4 py-2">{index + 1}</td>
                                        <td className="border px-4 py-2">{student.nim}</td>
                                        <td className="border px-4 py-2">{student.name}</td>
                                        <td className="border px-4 py-2">{student.seat}</td>
                                        <td className="border px-4 py-2">{student.status_finalized}</td>
                                        <td className="border px-4 py-2">{student.student_time_extension}</td>
                                        <td className="border px-4 py-2">{student.offense}</td>
                                        <td className="border px-4 py-2">
                                            <button className="bg-green-500 text-white py-1 px-2 rounded">Upload</button>
                                        </td>
                                        <td className="border px-4 py-2">
                                            <button className="bg-blue-500 text-white py-1 px-2 rounded">Download</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                <button
                    className="px-4 py-2 bg-blue-500 text-white rounded"
                    onClick={() => navigate('/')}
                >
                    Back to Home
                </button>
            </div>
        </div>
    );
}
