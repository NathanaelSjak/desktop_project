import { useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";
import { invoke } from "@tauri-apps/api/tauri";
import { useNavigate } from "react-router-dom";

interface StudentTransaction {
    transaction_id: string;
    nim: string;
    subject_code: string;
    subject_name: string;
    room_number: string;
    transaction_date: string;
    exam_start_time: string;
    exam_end_time: string;
    seat: number;
  }

export default function StudentHomePage() {
    const [transactions, setTransactions] = useState<StudentTransaction[]>([]);
    const [ongoingTransaction, setOngoingTransaction] = useState<StudentTransaction | null>(null);
    const [message, setMessage] = useState<string>('');
    const [file, setFile] = useState<File | null>(null);
    const [answerFileUrl, setAnswerFileUrl] = useState<string | null>(null);

    useEffect(() => {
      const fetchTransactions = async () => {
        try {
          const data: StudentTransaction[] = await invoke('get_student_transactions');
          setTransactions(data);

            const now = new Date();
            const ongoing = data.find(transaction => {
            const transactionDate = new Date(transaction.transaction_date);
            const endTime = new Date(transactionDate);
            const [hours, minutes] = transaction.exam_end_time.split(':').map(Number);
            endTime.setHours(hours, minutes);

            return now < endTime;
          });

          setOngoingTransaction(ongoing || null);
        } catch (error) {
          setMessage(`Failed to fetch transactions: ${error}`);
        }
      };

      fetchTransactions();
    }, []);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const selectedFile = e.target.files[0];
        if (selectedFile.type === 'application/zip') {
            setFile(selectedFile);
        } else {
            setMessage('Only .zip files are allowed');
        }
      }
    };

    const handleUpload = async () => {
        if (!file || !ongoingTransaction) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
        if (event.target?.result) {
            const fileContent = new Uint8Array(event.target.result as ArrayBuffer);
            try {
            await invoke('upload_student_answer', {
                transactionId: ongoingTransaction.transaction_id,
                nim: ongoingTransaction.nim,
                answerFile: Array.from(fileContent),
            });
            setMessage('File uploaded successfully');
            } catch (error) {
            setMessage(`Failed to upload file: ${error}`);
            }
        }
      };
      reader.readAsArrayBuffer(file);
    };

    const handleDownloadExamCase = async () => {
        if (!ongoingTransaction) return;

        try {
        const data = await invoke('get_exam_case', {
          transaction_id: ongoingTransaction.transaction_id,
          nim: ongoingTransaction.nim,
        });

        const blob = new Blob([data as BlobPart], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'exam_case.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (error) {
        setMessage(`Failed to download exam case: ${error}`);
      }
    };

    const handleDownloadAnswer = async () => {
      if (!ongoingTransaction) return;

      try {
        const data = await invoke('download_student_answer', {
          transactionId: ongoingTransaction.transaction_id,
          nim: ongoingTransaction.nim,
        });

        const blob = new Blob([data as BlobPart], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'uploaded_answer.zip';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      } catch (error) {
        setMessage(`Failed to download uploaded answer: ${error}`);
      }
    };

    const handleFinalize = async () => {
      if (!ongoingTransaction) return;

      const confirmed = window.confirm('Are you sure you want to finalize your answer?');
      if (!confirmed) return;

      try {
        await invoke('finalize_student_answer', {
          transactionId: ongoingTransaction.transaction_id,
          nim: ongoingTransaction.nim,
        });
        setMessage('Answer finalized successfully');
      } catch (error) {
        setMessage(`Failed to finalize answer: ${error}`);
      }
    };

    return (
      <div className="bg-purple-950 min-h-screen flex flex-col items-center">
        <NavBarComponent />
        <div className="bg-purple-500 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
          <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Student Home Page</h1>

          {ongoingTransaction ? (
            <div>
              <h2 className="text-xl font-semibold mb-2">Ongoing Exam Transaction</h2>
              <table className="table-auto w-full mb-4">
                <tbody>
                  <tr>
                    <td className="border px-4 py-2">Subject Code</td>
                    <td className="border px-4 py-2">{ongoingTransaction.subject_code}</td>
                  </tr>
                  <tr>
                    <td className="border px-4 py-2">Room</td>
                    <td className="border px-4 py-2">{ongoingTransaction.room_number}</td>
                  </tr>
                  <tr>
                    <td className="border px-4 py-2">Date</td>
                    <td className="border px-4 py-2">{ongoingTransaction.transaction_date}</td>
                  </tr>
                  <tr>
                    <td className="border px-4 py-2">Time</td>
                    <td className="border px-4 py-2">
                      {ongoingTransaction.exam_start_time} - {ongoingTransaction.exam_end_time}
                    </td>
                  </tr>
                  <tr>
                    <td className="border px-4 py-2">Seat Number</td>
                    <td className="border px-4 py-2">{ongoingTransaction.seat}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mb-4">
                <h2 className="text-xl font-semibold mb-2">Exam Case</h2>
                <p>You can download the exam case from the link below:</p>
                <button
                  onClick={handleDownloadExamCase}
                  className="text-blue-500 underline"
                >
                  Download Exam Case
                </button>
              </div>

              <div className="mb-4">
                <h2 className="text-xl font-semibold mb-2">Upload Your Answer</h2>
                <input type="file" accept=".zip" onChange={handleFileChange} />
                <button
                  onClick={handleUpload}
                  className="bg-blue-500 text-white py-2 px-4 rounded-lg hover:bg-blue-600 focus:outline-none focus:bg-blue-600 mt-2"
                >
                  Upload
                </button>
                {answerFileUrl && (
                  <div className="mt-2">
                    <p>Your uploaded answer:</p>
                    <button
                      onClick={handleDownloadAnswer}
                      className="text-blue-500 underline"
                    >
                      Download Uploaded Answer
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={handleFinalize}
                className="bg-red-500 text-white py-2 px-4 rounded-lg hover:bg-red-600 focus:outline-none focus:bg-red-600"
              >
                Finalize Answer
              </button>
            </div>
          ) : (
            <div>
              <h2 className="text-xl font-semibold mb-2">Your Exam Transactions</h2>
              <table className="table-auto w-full">
                <thead>
                  <tr>
                    <th className="px-4 py-2">Subject Code</th>
                    <th className="px-4 py-2">Subject Name</th>
                    <th className="px-4 py-2">Room</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Time</th>
                    <th className="px-4 py-2">Seat Number</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction.transaction_id}>
                      <td className="border px-4 py-2">{transaction.subject_code}</td>
                      <td className="border px-4 py-2">{transaction.subject_name}</td>
                      <td className="border px-4 py-2">{transaction.room_number}</td>
                      <td className="border px-4 py-2">{transaction.transaction_date}</td>
                      <td className="border px-4 py-2">
                        {transaction.exam_start_time} - {transaction.exam_end_time}
                      </td>
                      <td className="border px-4 py-2">{transaction.seat}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {message && <div className="mt-4 text-red-500">{message}</div>}
        </div>
      </div>
    );
}
