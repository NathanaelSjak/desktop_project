interface Report {
    report_id: string;
    transaction_id: string;
    transaction_date: string;
    transaction_room: number;
    nim: string;
    name: string;
    seat: string;
    evidence: Uint8Array;
    notes: string;
    proctoring_assistant: string;
}
