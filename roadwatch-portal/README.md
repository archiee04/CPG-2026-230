# RoadWatch

Design a modern government road-condition monitoring and pothole management web portal for Patiala, Punjab, India.

The portal should look like a professional civic-tech/government dashboard, not a generic commercial SaaS website. The design should be clean, trustworthy, data-driven, highly readable, and suitable for use by both government road authorities and citizens.

The current prototype is limited to Patiala, so all maps, sample road records, locations, and dashboard data should be focused on Patiala.

IMPORTANT DESIGN DIRECTION:

- Desktop-first responsive web application

- Clean government/civic interface

- White/light background with dark navy/blue primary elements

- Use severity colors consistently:

  - Green = Low

  - Yellow/Amber = Medium

  - Red = High/Critical

- Use cards, tables, maps, status badges, clear typography and subtle borders

- Avoid excessive gradients, flashy animations, or overly decorative UI

- Prioritize usability and information density

- Use realistic sample Patiala road names and pothole records

- Include clear navigation between all four pages

- The interface should feel like a real deployable government portal

GLOBAL HEADER:

Create a persistent top navigation bar containing:

- Government/Road Monitoring portal logo

- Portal name: "RoadWatch"

- Navigation:

  1. Dashboard

  2. Road Search

  3. Report a Problem

  4. Records

- Location indicator: "Patiala, Punjab"

- Government/Admin login/profile area on the right

- Optional notification bell

- On mobile, collapse navigation into a hamburger menu

PAGE 1: DASHBOARD / ROAD CONDITION OVERVIEW

Create a high-level government dashboard showing the current road-condition status across Patiala.

At the top:

- Page title: "Patiala Road Condition Dashboard"

- Subtitle: "AI-powered road condition monitoring and pothole management"

- Last updated timestamp

- Small "Live Monitoring" or "Data Updated" status indicator

KPI CARDS:

Create 5 prominent KPI cards:

1. Total Potholes Detected

2. Critical Potholes

3. Roads Monitored

4. Potholes Repaired

5. Pending Complaints

Each KPI should show:

- Large number

- Short descriptive label

- Small trend/change indicator if appropriate

- Appropriate icon

MAIN MAP:

Create a large interactive map occupying most of the page.

Map requirements:

- Center the map on Patiala

- Display roads and pothole markers

- Use severity-based marker colors:

  - Green = Low severity

  - Yellow = Medium severity

  - Red = High/Critical severity

- Cluster nearby pothole markers when zoomed out

- Include a legend explaining severity colors

- Add map controls for zoom and location

- Include filters above or beside the map:

  - Severity

  - Road

  - Status

  - Date detected

- Clicking a pothole marker should open a small popup containing:

  - Pothole ID

  - Road name

  - Coordinates

  - Severity score

  - Detection date

  - Current status

  - Small thumbnail image

  - "View Details" button

Below the map, include a compact analytics section:

- Severity distribution chart

- Repair status chart

- Recent detections table

RECENT DETECTIONS TABLE:

Columns:

- Pothole ID

- Road

- Severity

- Coordinates

- Detected On

- Status

- Action

Status examples:

- Detected

- Under Review

- Repair Scheduled

- Repaired

- Verified

PAGE 2: ROAD SEARCH / POTHOLE DETAILS

Create a dedicated road and area search page.

At the top:

Large search bar with placeholder:

"Search for a road, locality or area in Patiala..."

Examples:

- "Rajpura Road"

- "Leela Bhawan"

- "Urban Estate"

- "Tripuri"

Include search/filter controls:

- Search

- Severity

- Repair status

- Date range

When the user searches for a road or area, display:

A large result header:

"Rajpura Road"

with:

- Number of detected potholes

- Number of critical potholes

- Number repaired

- Last inspection date

Below this, display a vertical list/timeline of pothole records.

Each pothole record should contain:

- Pothole ID

- Exact road/location

- Latitude

- Longitude

- Severity score

- Severity category

- Number of detection passes

- Detection date

- Repair status

- Small pothole image icon/thumbnail

- "View Image" button

- "View on Map" button

SEVERITY SCORE:

Show a visually clear severity score such as:

"Severity Score: 82/100"

with a progress bar or circular indicator.

Use:

0–30 = Low

31–60 = Medium

61–80 = High

81–100 = Critical

IMAGE VIEW:

When the user clicks the image icon, open a modal showing:

- Full pothole image

- Pothole ID

- Road

- Coordinates

- Severity score

- Detection date

GOVERNMENT REPAIR ACTION:

For government/admin users, each pothole record should have a button:

"Upload Repair Evidence"

Clicking it opens a modal with:

- Upload repaired-road image

- Repair date

- Repair remarks

- Contractor/department field

- Submit button

After submission, change the record status to:

"Repair Completed – Awaiting Verification"

Show a clear completion/check icon once the repair has been verified.

Allow the government to compare:

Before Repair Image

vs

After Repair Image

PAGE 3: REPORT A ROAD PROBLEM / USER COMPLAINT

Create a citizen-facing complaint/report page.

Page title:

"Report a Road Problem"

Subtitle:

"Help us identify potholes and damaged roads in Patiala."

Create a simple form.

FIELDS:

1. Location

   - Search location

   - "Use my current location" button

   - Automatically populate latitude and longitude

2. Road / Area

   - Text/search field

3. Problem Type

   Dropdown:

   - Pothole

   - Road Cracking

   - Waterlogging

   - Damaged Road

   - Other

4. Severity perceived by citizen:

   - Low

   - Medium

   - High

   - Emergency/Critical

5. Description

   Large text box:

   "Describe the road problem..."

6. Upload Images

   - Drag-and-drop upload area

   - Allow multiple images

   - Image previews after upload

7. Optional contact information:

   - Name

   - Phone/email

8. Submit Complaint button

After submission:

Show a confirmation screen:

"Complaint Submitted Successfully"

Generate a complaint ID such as:

"PTL-2026-001245"

Show:

- Complaint ID

- Submitted location

- Current status

- Expected next step

Include a "Track Complaint" option.

COMPLAINT STATUS:

Use a visual progress tracker:

Submitted

→ Under Review

→ Inspection

→ Repair Scheduled

→ Repaired

→ Verified

PAGE 4: GOVERNMENT RECORDS / HISTORICAL DATA

Create an administrative records page where government officials can view historical road-condition data.

Page title:

"Road Condition Records"

Include filters:

- Date range

- Road

- Area

- Severity

- Repair status

- Complaint status

- Detection source

Add a searchable table.

TABLE COLUMNS:

- Pothole/Complaint ID

- Road

- Area

- Latitude

- Longitude

- Severity Score

- Severity Category

- Detection Date

- Number of Passes

- Source

- Repair Status

- Last Updated

- Action

Detection Source examples:

- AI Detection

- IMU + Vision

- Citizen Complaint

- Manual Inspection

Allow government users to:

- Open record

- View detection image

- View repair image

- View location on map

- Update status

- Add repair remarks

- View history

RECORD DETAILS PAGE/MODAL:

When a government official opens a record, show:

Pothole ID

Road

Coordinates

Severity score

Severity category

Detection history

Number of vehicle passes

Detection images

Repair images

Complaint history

Repair date

Repair remarks

Current status

Include a chronological activity timeline:

Detected

↓

Verified

↓

Repair Assigned

↓

Repair Completed

↓

Repair Evidence Uploaded

↓

Inspection/Verification

↓

Closed

ADMIN ANALYTICS:

At the top of the records page include summary cards:

- Total Records

- Open Issues

- Repairs Completed

- Average Repair Time

- High/Critical Issues

VISUALIZATION:

Include:

- Potholes detected over time

- Potholes repaired over time

- Severity distribution

- Roads with highest number of potholes

- Average repair time

USER ROLES:

Create two user experiences:

CITIZEN:

- View dashboard

- Search roads

- Report a problem

- Upload images

- Track complaint

GOVERNMENT/ADMIN:

- View dashboard

- Search roads

- View detailed pothole records

- Review citizen complaints

- Upload repaired-road evidence

- Update repair status

- View historical records

- Analyze road-condition trends

IMPORTANT SYSTEM CONCEPT:

The portal should visually represent that pothole information can come from multiple sources:

1. AI-based vehicle detection

2. IMU/vibration sensing

3. Multi-pass road observations

4. Citizen complaints

5. Manual government inspection

Repeated detections of the same pothole should be represented as one pothole record rather than separate records. Show a "Detection Passes" or "Observations" count to indicate how many times the pothole has been observed.

For example:

"Pothole PTL-042

Detected in 5 passes

Severity: 78/100

Status: Repair Scheduled"

MAP EXPERIENCE:

The map should be central to the application.

Use severity-based markers and allow users to click markers.

Marker popup:

Pothole ID

Road

Severity

Status

Coordinates

Image

View Details

When a pothole is selected, visually highlight its location on the map and show its detailed record beside/below the map.

OVERALL USER EXPERIENCE:

The four pages should feel like one connected system rather than four separate screens.

Navigation flow:

Dashboard

↓

Search Road

↓

Select Pothole

↓

View Image / Coordinates / Severity

↓

Government Uploads Repair Evidence

↓

Status becomes Repaired

↓

Record moves into Historical Records

Citizen flow:

Report a Problem

↓

Upload Image + Location

↓

Complaint ID Generated

↓

Government Reviews

↓

Inspection

↓

Repair

↓

Government Uploads Repair Image

↓

Complaint Marked Resolved

DESIGN DETAILS:

Use:

- Clear typography

- Rounded but not overly rounded cards

- Thin borders

- Subtle shadows

- Compact data tables

- Severity badges

- Map-focused layout

- Consistent icons

- Clear primary/secondary buttons

- Strong visual hierarchy

Do not make it look like a generic analytics template.

It should look like a serious **government road infrastructure monitoring and citizen grievance platform**.

Create realistic sample data for Patiala so the interface looks populated and functional.

Make all four pages visually consistent and interconnected.

## Development

You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
