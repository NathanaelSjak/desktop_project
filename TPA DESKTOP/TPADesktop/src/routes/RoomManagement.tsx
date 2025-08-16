import React, { useState, useEffect } from 'react';
import { invoke } from '@tauri-apps/api/tauri';
import { NavBarComponent } from '../components/NavBarComponent';

const timeSlots = [
    { label: "07:20", start: "07:20", end: "09:20" },
    { label: "09:20", start: "09:20", end: "11:20" },
    { label: "11:20", start: "11:20", end: "13:20" },
    { label: "13:20", start: "13:20", end: "15:20" },
    { label: "15:20", start: "15:20", end: "17:20" },
    { label: "17:20", start: "17:20", end: "19:20" }
];

export default function RoomManagement(){
    const [transactions, setTransactions] = useState<RoomTransaction[]>([]);
    const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
    const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [selectedRooms, setSelectedRooms] = useState<number[]>([]);
    const [tooltipData, setTooltipData] = useState<RoomTransaction | null>(null);
    const [tooltipPosition, setTooltipPosition] = useState<{ x: number, y: number } | null>(null);

    useEffect(() => {
        const fetchAvailableRooms = async () => {
            try {
                const data = await invoke<Room[]>('get_available_rooms');
                setAvailableRooms(data);
            } catch (error) {
                console.error('Failed to fetch available rooms:', error);
            }
        };

        fetchAvailableRooms();
    }, []);

    useEffect(() => {
        const fetchTransactions = async () => {
            try {
                const data = await invoke<RoomTransaction[]>('get_room_transactions', {
                    date: date,
                    room_numbers: selectedRooms,
                });
                setTransactions(data);
            } catch (error) {
                console.error('Failed to fetch transactions:', error);
            }
        };

        fetchTransactions();
    }, [date, selectedRooms]);

    const handleMouseOver = (transaction: RoomTransaction, event: React.MouseEvent) => {
        setTooltipData(transaction);
        setTooltipPosition({ x: event.clientX, y: event.clientY });
    };

    const handleMouseOut = () => {
        setTooltipData(null);
        setTooltipPosition(null);
    };

    const isTimeSlotOccupied = (transaction: RoomTransaction, slotStart: string, slotEnd: string) => {
        return (transaction.transaction_start_time <= slotEnd && transaction.transaction_end_time >= slotStart);
    };

    const groupedTransactions = transactions.reduce((acc: { [key: number]: RoomTransaction[] }, transaction) => {
        if (!acc[transaction.room_number]) {
            acc[transaction.room_number] = [];
        }
        acc[transaction.room_number].push(transaction);
        return acc;
    }, {});

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="bg-purple-200 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
                <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Room Management</h1>
                <div className="mb-4 flex justify-between">
                    <div>
                        <label className="block text-gray-700 font-bold mb-2">Date:</label>
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-2">Room Numbers:</label>
                        <select
                            multiple
                            value={selectedRooms.map(String)}
                            onChange={(e) =>
                                setSelectedRooms(Array.from(e.target.selectedOptions, (option) => parseInt(option.value)))
                            }
                            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500 bg-purple-500"
                        >
                            {availableRooms.map((room) => (
                                <option key={room.room_number} value={room.room_number}>
                                    {room.room_number} - Capacity: {room.room_capacity} - Campus: {room.campus}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full bg-purple-400">
                        <thead>
                            <tr>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Room Number</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Room Capacity</th>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Campus</th>
                                {timeSlots.map(slot => (
                                    <th key={slot.label} className="py-2 px-4 border-b-2 border-purple-300">{slot.label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {availableRooms.map(room => (
                                <tr key={room.room_number}>
                                    <td className="py-2 px-4 border-b border-purple-200">{room.room_number}</td>
                                    <td className="py-2 px-4 border-b border-purple-200">{room.room_capacity}</td>
                                    <td className="py-2 px-4 border-b border-purple-200">{room.campus}</td>
                                    {timeSlots.map(slot => (
                                        <td
                                            key={slot.label}
                                            className={`py-2 px-4 border-b border-purple-200 ${groupedTransactions[room.room_number]?.some(transaction => isTimeSlotOccupied(transaction, slot.start, slot.end)) ? 'bg-red-600' : ''}`}
                                            onMouseOver={(e) => {
                                                const transaction = groupedTransactions[room.room_number]?.find(transaction => isTimeSlotOccupied(transaction, slot.start, slot.end));
                                                if (transaction) handleMouseOver(transaction, e);
                                            }}
                                            onMouseOut={handleMouseOut}
                                        ></td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {tooltipData && tooltipPosition && (
                    <div
                        className="fixed bg-purple-700 border border-gray-300 p-2 rounded shadow-lg"
                        style={{ top: tooltipPosition.y + 5, left: tooltipPosition.x + 5 }}
                    >
                        <p><strong>Transaction ID:</strong> {tooltipData.transaction_id}</p>
                        <p><strong>Date:</strong> {tooltipData.transaction_date}</p>
                        <p><strong>Room Number:</strong> {tooltipData.room_number}</p>
                        <p><strong>Room Capacity:</strong> {tooltipData.room_capacity}</p>
                        <p><strong>Start Time:</strong> {tooltipData.transaction_start_time}</p>
                        <p><strong>End Time:</strong> {tooltipData.transaction_end_time}</p>
                    </div>
                )}
                <div className="mt-4">
                    <p><strong>Legend:</strong></p>
                    <p className="text-red-600">Red: Scheduled Exam</p>
                    <p className="text-white">White: Available</p>
                </div>
            </div>
        </div>
    );
}

