import { Navigate, Route, Routes } from "react-router";
import type { ReactNode } from "react";
import type { Role } from "./api/types";
import { RequireRole } from "./auth/RequireRole";
import { AdminAnnouncements } from "./pages/admin/AdminAnnouncements";
import { AdminAttendance } from "./pages/admin/AdminAttendance";
import { AdminPhotos } from "./pages/admin/AdminPhotos";
import { Photos } from "./pages/member/Photos";
import { AdminVideos } from "./pages/admin/AdminVideos";
import { Activity } from "./pages/manager/Activity";
import { Deleted } from "./pages/manager/Deleted";
import { Members } from "./pages/manager/Members";
import { Overview } from "./pages/manager/Overview";
import { Report } from "./pages/manager/Report";
import { Settings } from "./pages/manager/Settings";
import { Home } from "./pages/member/Home";
import { MySundays } from "./pages/member/MySundays";
import { Profile } from "./pages/member/Profile";
import { Videos } from "./pages/member/Videos";
import { SignIn } from "./pages/public/SignIn";
import { SignUp } from "./pages/public/SignUp";
import { Welcome } from "./pages/public/Welcome";

const ANYONE: Role[] = ["member", "admin", "manager"];
const STAFF: Role[] = ["admin", "manager"];
const MANAGER: Role[] = ["manager"];
const guard = (roles: Role[], page: ReactNode) => <RequireRole roles={roles}>{page}</RequireRole>;

/** One URL per page. */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/home" element={guard(ANYONE, <Home />)} />
      <Route path="/videos" element={guard(ANYONE, <Videos />)} />
      <Route path="/photos" element={guard(ANYONE, <Photos />)} />
      <Route path="/sundays" element={guard(ANYONE, <MySundays />)} />
      <Route path="/profile" element={guard(ANYONE, <Profile />)} />
      <Route path="/admin/videos" element={guard(STAFF, <AdminVideos />)} />
      <Route path="/admin/photos" element={guard(STAFF, <AdminPhotos />)} />
      <Route path="/admin/announcements" element={guard(STAFF, <AdminAnnouncements />)} />
      <Route path="/admin/attendance" element={guard(STAFF, <AdminAttendance />)} />
      <Route path="/admin/members" element={guard(STAFF, <Members />)} />
      <Route path="/manager" element={guard(MANAGER, <Overview />)} />
      <Route path="/manager/activity" element={guard(MANAGER, <Activity />)} />
      <Route path="/manager/report" element={guard(MANAGER, <Report />)} />
      <Route path="/manager/members" element={guard(MANAGER, <Members />)} />
      <Route path="/manager/settings" element={guard(MANAGER, <Settings />)} />
      <Route path="/manager/deleted" element={guard(MANAGER, <Deleted />)} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
