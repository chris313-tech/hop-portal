# House of Power Ministry International — Church Portal: Design

Date: 2026-12-19
Prototype (look and flows, approved): https://claude.ai/artifact/WpMaahk8cKvyYs4LBqiSJs

## Intent

A web system for House of Power Ministry International (HOP) that replaces the paper attendance register and keeps members connected to services. Members sign in on their phones and press one big **Present** button on Sundays. It only counts if they are physically at church. The heads (administration) post service videos and announcements. The manager sees everything: attendance split by males and females with totals, activity and members.

Many members cannot read well. The member side must work by pictures, colour and one obvious button, not by reading.

## Goals

- Members create an account (name, phone, gender, photo, PIN) and sign in with phone number + PIN.
- On Sundays during check-in hours, a member presses **Present**. It records attendance only when they are inside the church's geofence.
- Attendance is grouped into males and females, with a total, per Sunday.
- Admins post service videos (YouTube links) and announcements, see today's attendance, and remove content and members.
- The manager sees an overview, activity, an attendance report, and members and roles; manages settings; and can remove anything or anyone.

## Non-goals (for now)

- Native app-store apps. It is a mobile-friendly website (can be added to the home screen).
- Storing video files. Videos live on YouTube.
- Giving/payments, SMS broadcasts, chat between members.
- Twi voice prompts (planned later; see Open items).

## Anti-goals (failure even if it "works")

- A member who is not at church can mark themselves present by normal means.
- A member who cannot read cannot work out how to check in.
- Anyone except the manager can give themselves or others admin rights.
- A wrong tap permanently deletes a member or a video.

## Users and roles

| Role | Who | Can |
|---|---|---|
| Member | Any church member | Check in, watch videos, read messages, see own attendance, edit own profile photo |
| Admin | Elders / heads | Everything a member can, plus: add/remove videos, post/remove announcements, see today's attendance, remove **members** |
| Manager | The church manager (one or more) | Everything, plus: overview, activity, attendance report, promote/demote admins, remove admins/elders, church settings |

Everyone signs up as a Member. Only the Manager changes roles. The first Manager account is created by a setup step during deployment.

## Screens (as in the prototype)

**Member app (phone):**
- Welcome page: church photo, logo, "Welcome to House of Power Ministry International", motto "Heaven Oo!!! Ɛho ɛna Yɛpɛ".
- Sign in page and Create account page, linked to each other.
- Home, Videos and My Sundays pages, each its own page, with large icon tabs.

**Administration:** separate pages for Service videos, Announcements and Today's attendance.

**Manager:** separate pages for Overview, Activity, Attendance report, Members & roles and Church settings, plus a link into the admin tools.

Every tab or menu item is its own page (its own URL), not a tab switch inside one page.

**Additions agreed after the prototype (built in code, no prototype):**
1. **Messages button** at the top of the member Home page. It opens a pop-up with the latest announcements, with a badge for unread ones.
2. **Profile pictures.** Members add a photo at sign-up or later, from the camera or gallery. It is shown on their Home page and in admin and manager lists.
3. **Delete buttons** on members, admins/elders, announcements and videos, following the role table above. Every delete asks for confirmation. Deleted items are hidden immediately and can be restored by the manager for 30 days, then removed for good.

## Key rules

**Check-in**
- Allowed only on Sundays, between the check-in hours set by the manager (default 8:00 AM – 1:00 PM, Ghana time, Africa/Accra).
- The phone sends its GPS position. The **server** computes the distance to the church location and accepts the check-in only if it is within the set radius (default 150 m). The phone's own answer is never trusted.
- If the GPS accuracy is too poor (worse than 100 m), the member is asked to try again outside or near a window.
- One check-in per member per Sunday; pressing again just shows "You are present".
- Rejected attempts are logged (shown to the manager as "blocked check-ins").
- Each check-in stores the time, the distance from church and the member's gender at that moment.
- Known limit: a determined person can fake GPS with special apps. Accepted for a church register.

**Member screens for low literacy**
- The Home page is mainly one large PRESENT button. Its results are shown by colour + picture + two or three words: green tick "YOU ARE PRESENT", orange church/pin "GO TO CHURCH FIRST".
- A "Listen" button reads the current message aloud (English, using the phone's voice).
- Buttons are at least 48 px tall; the tabs use pictures with short labels.

**Accounts**
- Sign-up: full name, phone number (Ghana format, unique), gender (Male/Female, required), profile photo (optional at sign-up), 4-digit PIN.
- Sign-in: phone number + PIN. After 5 wrong PINs, the account is locked for 15 minutes. An admin or the manager can reset a member's PIN.

**Videos**
- Admins paste a YouTube link with title, service date and preacher. The system checks it is a valid YouTube link.
- Members see each service as a video card: the YouTube thumbnail with a large play button, title and date.
- Tapping play first tries to play the video **inside the app** (YouTube player embedded in the page). If it cannot play there (the channel has blocked embedding, the video is private, or the player fails to load), the app **opens the video in YouTube** instead (the YouTube app on phones, or youtube.com).
- A small "Watch on YouTube" link under the player is always there as a backup.
- The church's channel can keep services "unlisted".

**Reports**
- Attendance report: per Sunday, males, females and total; 8-week totals and averages; download as a spreadsheet (CSV).

## Approach

Three ways to build it were considered:

1. **Web app with a separate front end and API (chosen; first proposed as Next.js + Supabase, changed by the user to React + FastAPI).** The React front end serves phone and computer screens; the FastAPI back end holds the data, sign-in, photos and the role rules. Free tools, low running cost, each part can be run and debugged on its own. It matches "a website members open on their phones".
2. **WordPress with plugins.** Quick for content, but a server-checked geofence, the role rules and the custom simple Home page would fight the plugins. Rejected.
3. **Native Android app + backend.** Better GPS control, but needs app-store publishing and updates on every phone, and still needs the admin/manager web pages. Rejected for the first version.

Chosen: approach 1. The user picked React for the front end and FastAPI for the back end, kept in two separate folders.

## How it gets made (decided)

(Updated at the user's request: React front end + FastAPI back end, in two separate folders.)

- `frontend/`: React (Vite, TypeScript), React Router (one URL per page), its own files per page/component, its own dev server. Talks to the back end only over HTTP (JSON API).
- `backend/`: FastAPI (Python), SQLAlchemy + Alembic migrations, PostgreSQL in production and SQLite for local development, JWT sign-in tokens, PIN hashing with bcrypt, profile photos saved to an uploads folder (swappable for cloud storage later). Role checks are enforced in the API on every request.
- Each folder runs and is debugged on its own, with its own README, settings file and tests.
- Look: navy #1B2A4A, teal #0F766E, yellow #F5B800, font Plus Jakarta Sans, church logo and photo, as in the prototype.

## Builder's calls (marked as mine, can be changed)

- **Phone + PIN sign-in:** the API stores a bcrypt hash of the PIN, issues a JWT on success, and enforces rate limiting and lockout.
- **"Messages" means announcements** posted by admins and the manager. There are no private one-to-one messages in this version.
- **Admins and elders are the same role** ("Admin").
- **Profile photos** are resized to 512 px and stored in the back end uploads folder. Only signed-in users can see them.
- **Removal is soft for 30 days** (see Additions, item 3).
- **The church location** is set by the manager pressing "Use my location" while standing in church, or by typing the coordinates.

## Open items (do not block the build)

- Twi voice recordings for the Listen button: someone from the church records about four short messages; the system plays them when the phone's language is set to Twi.
- The real church GPS location, check-in radius and hours: set by the manager in Church settings after launch.
- Domain name and who pays for hosting once usage goes past the free tiers.
