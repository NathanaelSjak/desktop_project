interface Transaction {
    transaction_id: string;
    transaction_date: string;
    subject_code: string;
    subject_name: string;
    transaction_start_time: string;
    transaction_end_time: string;
    transaction_room: number;
    transaction_status: string;
    proctoring_assistant: string | null;
  }
