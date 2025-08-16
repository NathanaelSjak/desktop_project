import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";
import { RouterProvider, createBrowserRouter } from "react-router-dom";
import HomePage from "./routes/HomePage";
import LoginPage from "./routes/LoginPage";
import ProfilePage from "./routes/ProfilePage";
import UserManagement from "./routes/UserManagement";
import SubjectManagement from "./routes/SubjectManagement";
import AllocateStudents from "./routes/AllocateStudents";
import ViewSchedule from "./routes/VIewSchedule";
import AllocateAssistant from "./routes/AllocateAssistant";
import AssistantSchedulePage from "./routes/AssistantSchedulePage";
import StudentSchedulePage from "./routes/StudentSchedulePage";
import RoomManagement from "./routes/RoomManagement";
import TransactionDetail from "./routes/TransactionDetail";
import StudentHomePage from "./routes/StudentHomePage";
import ReportManagement from "./routes/ReportManagement";
import ReportManagementDetails from "./routes/ReportManagementDetail";
import ReportManagementDetail from "./routes/ReportManagementDetail";

const router = createBrowserRouter([
    {
      path: "/",
      element: <HomePage/>,
    },
    {
        path: "/auth/login",
        element: <LoginPage/>,
      },
    {
        path: "/profile",
        element: <ProfilePage/>,
      },
    {
        path: "/usermanagement",
        element: <UserManagement/>,
      },
    {
        path: "/subjectmanagement",
        element: <SubjectManagement/>,
      },
    {
        path: "/allocatestudents",
        element: <AllocateStudents/>,
      },
    {
        path: "/allocateassistants",
        element: <AllocateAssistant/>,
      },
    {
        path: "/viewschedule",
        element: <ViewSchedule/>,
      },
    {
        path: "/assistantschedule",
        element: <AssistantSchedulePage/>,
      },
    {
        path: "/studentschedule",
        element: <StudentSchedulePage/>,
      },
    {
        path: "/roommanagement",
        element: <RoomManagement/>,
      },
    {
        path: "/transaction_detail/:transaction_id",
        element: <TransactionDetail/>,
      },
    {
        path: "/student/home",
        element: <StudentHomePage/>,
      },
    {
        path: "/reporttransaction",
        element: <ReportManagement/>,
      },
      {
        path: "/report_detail/:report_id",
        element: <ReportManagementDetail />,
      },
  ]);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
