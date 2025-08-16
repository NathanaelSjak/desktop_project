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

export default function AssistantSchedulePage() {
    const [assistants, setAssistants] = useState<Assistant[]>([]);
    const [schedules, setSchedules] = useState<AssistantSchedule[]>([]);
    const [generation, setGeneration] = useState<string>('');
    const [initial, setInitial] = useState<string>('');
    const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [tooltipData, setTooltipData] = useState<AssistantSchedule | null>(null);
    const [tooltipPosition, setTooltipPosition] = useState<{ x: number, y: number } | null>(null);

    useEffect(() => {
        const fetchAssistants = async () => {
            try {
                const data = await invoke<Assistant[]>('get_assistants');
                setAssistants(data);
            } catch (error) {
                console.error('Failed to fetch assistants:', error);
            }
        };

        fetchAssistants();
    }, []);

    useEffect(() => {
        const fetchSchedules = async () => {
            try {
                const data = await invoke<AssistantSchedule[]>('get_assistant_schedule', {
                    date: date,
                    generation: generation || null,
                    initial: initial || null
                });
                setSchedules(data);
            } catch (error) {
                console.error('Failed to fetch schedules:', error);
            }
        };

        fetchSchedules();
    }, [date, generation, initial]);

    const handleMouseOver = (schedule: AssistantSchedule, event: React.MouseEvent) => {
        setTooltipData(schedule);
        setTooltipPosition({ x: event.clientX, y: event.clientY });
    };

    const handleMouseOut = () => {
        setTooltipData(null);
        setTooltipPosition(null);
    };

    const isTimeSlotOccupied = (schedule: AssistantSchedule, slotStart: string, slotEnd: string) => {
        return (schedule.exam_start_time <= slotEnd && schedule.exam_end_time >= slotStart);
    };

    const groupedSchedules = schedules.reduce((acc: { [key: string]: AssistantSchedule[] }, schedule) => {
        if (!acc[schedule.initial]) {
            acc[schedule.initial] = [];
        }
        acc[schedule.initial].push(schedule);
        return acc;
    }, {});

    const handleGenerationSearch = () => {
        setGeneration(generation);
    };

    const handleClearGenerationSearch = () => {
        setGeneration('');
    };

    const handleInitialSearch = () => {
        setInitial(initial);
    };

    const handleClearInitialSearch = () => {
        setInitial('');
    };

    return (
        <div className="bg-purple-950 min-h-screen flex flex-col items-center">
            <NavBarComponent />
            <div className="bg-purple-200 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
                <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Assistant Schedule</h1>
                <div className="mb-4 flex justify-between">
                    <div>
                        <label className="block text-gray-700 font-bold mb-2">Generation:</label>
                        <input
                            type="text"
                            value={generation}
                            onChange={(e) => setGeneration(e.target.value)}
                            placeholder="Enter generation"
                            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                        />
                        <button
                            onClick={handleGenerationSearch}
                            className="bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600 mt-2"
                        >
                            Search
                        </button>
                        <button
                            onClick={handleClearGenerationSearch}
                            className="bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600 focus:outline-none focus:bg-gray-600 mt-2 ml-2"
                        >
                            Clear
                        </button>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-2">Initial:</label>
                        <input
                            type="text"
                            value={initial}
                            onChange={(e) => setInitial(e.target.value)}
                            placeholder="Enter initial"
                            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                        />
                        <button
                            onClick={handleInitialSearch}
                            className="bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600 mt-2"
                        >
                            Search
                        </button>
                        <button
                            onClick={handleClearInitialSearch}
                            className="bg-gray-500 text-white py-2 px-4 rounded-lg hover:bg-gray-600 focus:outline-none focus:bg-gray-600 mt-2 ml-2"
                        >
                            Clear
                        </button>
                    </div>
                    <div>
                        <label className="block text-gray-700 font-bold mb-2">Date:</label>
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="border border-gray-300 rounded-lg px-3 py-2 w-full focus:outline-none focus:border-blue-500"
                        />
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="min-w-full bg-purple-400">
                        <thead>
                            <tr>
                                <th className="py-2 px-4 border-b-2 border-purple-300">Assistant Initial</th>
                                {timeSlots.map(slot => (
                                    <th key={slot.label} className="py-2 px-4 border-b-2 border-purple-300">{slot.label}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {assistants
                                .filter(assistant => !generation || assistant.initial.includes(generation))
                                .filter(assistant => !initial || assistant.initial.includes(initial))
                                .map(assistant => (
                                    <tr key={assistant.initial}>
                                        <td className="py-2 px-4 border-b border-purple-200">{assistant.initial}</td>
                                        {timeSlots.map(slot => (
                                            <td
                                                key={slot.label}
                                                className={`py-2 px-4 border-b border-purple-200 ${groupedSchedules[assistant.initial]?.some(schedule => isTimeSlotOccupied(schedule, slot.start, slot.end)) ? 'bg-red-600' : ''}`}
                                                onMouseOver={(e) => {
                                                    const schedule = groupedSchedules[assistant.initial]?.find(schedule => isTimeSlotOccupied(schedule, slot.start, slot.end));
                                                    if (schedule) handleMouseOver(schedule, e);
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
                        className="fixed bg-purple-500 border border-gray-300 p-2 rounded shadow-lg"
                        style={{ top: tooltipPosition.y + 5, left: tooltipPosition.x + 5 }}
                    >
                        <p><strong>Transaction ID:</strong> {tooltipData.transaction_id}</p>
                        <p><strong>Date:</strong> {tooltipData.transaction_date}</p>
                        <p><strong>Subject Code:</strong> {tooltipData.subject_code}</p>
                        <p><strong>Start Time:</strong> {tooltipData.exam_start_time}</p>
                        <p><strong>End Time:</strong> {tooltipData.exam_end_time}</p>
                        <p><strong>Workload:</strong> {tooltipData.workload}</p>
                    </div>
                )}
                <div className="mt-4">
                    <p><strong>Legend:</strong></p>
                    <p className="text-red-600">Red: Scheduled Exam</p>
                </div>
            </div>
        </div>
    );
}
