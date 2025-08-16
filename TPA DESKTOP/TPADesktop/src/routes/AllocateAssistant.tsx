import { invoke } from "@tauri-apps/api/tauri";
import { useEffect, useState } from "react";
import { NavBarComponent } from "../components/NavBarComponent";

export default function AllocateAssistant() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTransactions, setSelectedTransactions] = useState<Transaction[]>([]);
  const [generation, setGeneration] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUsers, setSelectedUsers] = useState<User[]>([]);
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [message, setMessage] = useState('');
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    const fetchTransactions = async () => {
      try {
        const data = await invoke<Transaction[]>('get_transactions_without_proctoring_assistant');
        console.log('Fetched transactions:', data);
        setTransactions(data);
      } catch (error) {
        console.error("Failed to fetch transactions:", error);
      }
    };
    fetchTransactions();
  }, []);

  useEffect(() => {
    if (generation) {
      const fetchUsers = async () => {
        try {
          const data = await invoke<User[]>('get_assistants', { generation });
          console.log('Fetched assistants:', data);
          setUsers(data);
        } catch (error) {
          console.error("Failed to fetch assistants:", error);
        }
      };
      fetchUsers();
    }
  }, [generation]);

  const checkAvailability = async () => {
    if (selectedUsers.length > 0 && selectedTransactions.length > 0) {
      try {
        let allAvailable = true;

        for (const user of selectedUsers) {
          for (const transaction of selectedTransactions) {
            const available = await invoke<boolean>('is_assistant_available', {
              assistantNim: user.nim,
              examStart: transaction.transaction_start_time,
              examEnd: transaction.transaction_end_time,
            });
            console.log(`Availability for ${user.nim} in transaction ${transaction.transaction_id}:`, available);
            if (!available) {
              allAvailable = false;
              break;
            }
          }
          if (!allAvailable) break;
        }

        setIsAvailable(allAvailable);
        setAvailabilityChecked(true);
      } catch (error) {
        console.error("Failed to check availability:", error);
      }
    }
  };

  const handleAllocate = async () => {
    if (isAvailable && selectedUsers.length > 0 && selectedTransactions.length > 0) {
      try {
        for (const transaction of selectedTransactions) {
          await invoke('allocate_assistant', {
            transactionId: transaction.transaction_id,
            assistantInitial: selectedUsers.map(user => user.initial).join(', ') || '',
            subjectCode: transaction.subject_code,
            transactionDate: transaction.transaction_date,
            examStartTime: transaction.transaction_start_time,
            examEndTime: transaction.transaction_end_time,
          });
        }
        setMessage('Allocation successful');
      } catch (error) {
        setMessage(`Allocation failed: ${error}`);
      }
      setShowPopup(true);
      console.log('Popup should be shown now.');

      // Automatically close the popup after a delay
      setTimeout(() => {
        setShowPopup(false);
        console.log('Popup closed automatically.');
      }, 3000); // Adjust the delay time as needed (3000 ms = 3 seconds)
    } else {
      setMessage('Assistant is not available');
      setShowPopup(true);
      console.log('Popup should be shown now.');

      // Automatically close the popup after a delay
      setTimeout(() => {
        setShowPopup(false);
        console.log('Popup closed automatically.');
      }, 3000); // Adjust the delay time as needed (3000 ms = 3 seconds)
    }
  };

  const closePopup = () => {
    setShowPopup(false);
    console.log('Popup closed.');
  };

  const handleUserChange = (user: User) => {
    setSelectedUsers(prevSelectedUsers =>
      prevSelectedUsers.includes(user)
        ? prevSelectedUsers.filter(u => u !== user)
        : [...prevSelectedUsers, user]
    );
  };

  const handleTransactionChange = (transaction: Transaction) => {
    setSelectedTransactions(prevSelectedTransactions =>
      prevSelectedTransactions.includes(transaction)
        ? prevSelectedTransactions.filter(t => t !== transaction)
        : [...prevSelectedTransactions, transaction]
    );
  };

  const handleGenerationClick = (generation: string) => {
    setGeneration(generation);
  };

  const generateButtons = () => {
    const buttons = [];
    for (let year = 24; year >= 14; year--) {
      for (let term = 2; term >= 0; term--) {
        buttons.push(
          <button
            key={`${year}-${term}`}
            onClick={() => handleGenerationClick(`${year}-${term}`)}
            className="px-4 py-2 bg-blue-500 text-white rounded mr-2 mb-2"
          >
            {`${year}-${term}`}
          </button>
        );
      }
    }
    return buttons;
  };

  return (
    <div className="bg-purple-950 min-h-screen flex flex-col items-center">
      <NavBarComponent />
      <div className="bg-purple-200 p-8 rounded-lg shadow-md w-full max-w-6xl m-10">
        <h1 className="text-3xl font-bold mb-4 text-center text-purple-900">Allocate Assistant</h1>

        <div className="mb-4">
          <h2 className="text-xl font-semibold mb-2">Transactions</h2>
          <table className="table-auto w-full">
            <thead>
              <tr>
                <th className="px-4 py-2">Transaction ID</th>
                <th className="px-4 py-2">Subject</th>
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Start Time</th>
                <th className="px-4 py-2">End Time</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map(transaction => (
                <tr
                  key={transaction.transaction_id}
                  className="cursor-pointer"
                  onClick={() => handleTransactionChange(transaction)}
                  style={{
                    backgroundColor: selectedTransactions.includes(transaction) ? '#d1e7dd' : 'transparent'
                  }}
                >
                  <td className="border px-4 py-2">{transaction.transaction_id}</td>
                  <td className="border px-4 py-2">{transaction.subject_name}</td>
                  <td className="border px-4 py-2">{transaction.transaction_date}</td>
                  <td className="border px-4 py-2">{transaction.transaction_start_time}</td>
                  <td className="border px-4 py-2">{transaction.transaction_end_time}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedTransactions.length > 0 && (
          <div className="mb-4">
            <h2 className="text-xl font-semibold mb-2">Select Generation</h2>
            <div className="flex flex-wrap mb-4">
              {generateButtons()}
            </div>
            {users.length > 0 && (
              <div>
                <h2 className="text-xl font-semibold mb-2">Assistants</h2>
                <div className="list-disc list-inside">
                  {users.map(user => (
                    <label key={user.bn_number} className="block cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedUsers.includes(user)}
                        onChange={() => handleUserChange(user)}
                        className="mr-2"
                      />
                      {user.name} ({user.initial})
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {selectedTransactions.length > 0 && selectedUsers.length > 0 && (
          <div className="mb-4">
            <h2 className="text-xl font-semibold mb-2">Allocate Assistant</h2>
            <div>
              <button onClick={checkAvailability} className="px-4 py-2 bg-blue-500 text-white rounded mb-2">
                Check Availability
              </button>
            </div>
            {availabilityChecked && (
              <div>
                <p>{isAvailable ? 'Assistant is available' : 'Assistant is not available'}</p>
                {isAvailable && (
                  <button onClick={handleAllocate} className="px-4 py-2 bg-green-500 text-white rounded">
                    Allocate
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showPopup && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-purple-400 p-6 rounded shadow-lg text-center">
              <p className="mb-4">{message}</p>
              <div>
                <button onClick={closePopup} className="px-4 py-2 bg-red-500 text-white rounded mr-2">
                  Close
                </button>
                {isAvailable && (
                  <button onClick={handleAllocate} className="px-4 py-2 bg-green-500 text-white rounded">
                    Allocate
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
