import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { invoke } from '@tauri-apps/api/tauri';
import { NavBarComponent } from '../components/NavBarComponent';


export default function ReportManagementDetail() {
    const { transaction_id } = useParams<{ transaction_id: string }>();
    const [reportDetails, setReportDetails] = useState<Report | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalImage, setModalImage] = useState<string | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchReportDetails = async () => {
            try {
                const data: Report = await invoke('get_current_report');
                setReportDetails(data);
            } catch (error) {
                console.error('Failed to fetch report details:', error);
            }
        };

        fetchReportDetails();
    }, [transaction_id]);

    const openModal = (image: Uint8Array) => {
        setModalImage(arrayBufferToBase64(image));
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setModalImage(null);
    };

    const arrayBufferToBase64 = (buffer: Uint8Array) => {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return window.btoa(binary);
    };

    if (!reportDetails) {
        return <div>Loading...</div>;
    }

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="bg-purple-400 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
                <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Report Management Details</h1>
                <button
                    className="px-4 py-2 bg-blue-500 text-white rounded mb-4"
                    onClick={() => navigate(-1)}
                >
                    Back
                </button>
                <div className="mb-4">
                    <h2 className="text-xl font-semibold mb-2">Transaction Details</h2>
                    <table className="table-auto w-full">
                        <tbody>
                            <tr>
                                <td className="border px-4 py-2">Transaction ID</td>
                                <td className="border px-4 py-2">{reportDetails.transaction_id}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Proctoring Assistant</td>
                                <td className="border px-4 py-2">{reportDetails.proctoring_assistant}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Date</td>
                                <td className="border px-4 py-2">{reportDetails.transaction_date}</td>
                            </tr>
                            <tr>
                                <td className="border px-4 py-2">Room</td>
                                <td className="border px-4 py-2">{reportDetails.transaction_room}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div className="mb-4">
                    <h2 className="text-xl font-semibold mb-2">Cheating Students</h2>
                    <table className="table-auto w-full">
                        <thead>
                            <tr>
                                <th className="py-2 px-4 border-b-2 border-purple-300">NIM</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Name</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Seat</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Notes</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Evidence</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr key={reportDetails.nim}>
                                <td className="border px-4 py-2">{reportDetails.nim}</td>
                                <td className="border px-4 py-2">{reportDetails.name}</td>
                                <td className="border px-4 py-2">{reportDetails.seat}</td>
                                <td className="border px-4 py-2">{reportDetails.notes}</td>
                                <td className="border px-4 py-2">
                                    <button onClick={() => openModal(reportDetails.evidence)}>
                                        <img src={`data:image/jpeg;base64,${arrayBufferToBase64(reportDetails.evidence)}`} alt="Evidence" className="w-10 h-10" />
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            {isModalOpen && modalImage && (
                <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-75">
                    <div className="bg-white p-4 rounded-lg">
                        <img src={`data:image/jpeg;base64,${modalImage}`} alt="Evidence" />
                        <button onClick={closeModal} className="mt-4 px-4 py-2 bg-red-500 text-white rounded">
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
