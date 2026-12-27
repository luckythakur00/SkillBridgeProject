# SkillBridge

A MERN stack application with a React frontend and an Express/Node.js
backend, using MongoDB for data storage.

> Update the project-specific feature details and commands below to
> match the final implementation before submitting.

## Features

The application is organised into a frontend and backend:

-   React-based user interface.
-   Node.js and Express.js backend for handling application requests.
-   MongoDB integration for storing application data.
-   API-based communication between the frontend and backend.

Add the main user-facing features here: - \[Add feature 1\] - \[Add
feature 2\] - \[Add feature 3\]

## Tech Stack

-   **Frontend:** React.js
-   **Backend:** Node.js, Express.js
-   **Database:** MongoDB
-   **Development tools:** Git, GitHub, VS Code

Add any other libraries used by the project (for example, React Router,
Axios, Mongoose, or Tailwind CSS) only if they are present in the
project.

## Project Structure

The repository is split into two main folders:

``` text
NextGEN-Project/
├── Backend/       # Express server, API routes and database integration
└── Project/       # React frontend
```

The exact files and subfolders may vary as the project develops.

## Application Architecture

The frontend runs as a React application and communicates with the
backend through HTTP API requests. The Express server handles those
requests, performs the required application logic, and interacts with
MongoDB when data needs to be stored or retrieved. The backend then
sends a response to the frontend.

``` text
React Frontend  →  Express / Node.js API  →  MongoDB
       ↑                    |
       └──── API response ──┘
```

## Getting Started

### Prerequisites

Make sure you have the following installed:

-   Node.js and npm
-   MongoDB (local installation or MongoDB Atlas)
-   Git

### 1. Clone the repository

``` bash
git clone <YOUR_PUBLIC_GITHUB_REPOSITORY_URL>
cd NextGEN-Project
```

### 2. Install frontend dependencies

``` bash
cd Project
npm install
```

### 3. Install backend dependencies

Open a second terminal from the project root:

``` bash
cd Backend
npm install
```

### 4. Configure environment variables

Create a `.env` file inside the `Backend` folder. Use the variable names
expected by the backend code. Based on the current development
configuration, these may include:

``` env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
CLIENT_URL=http://localhost:5173
```

Use your own values. Do not commit your real `.env` file, database
credentials, or JWT secret to GitHub. If needed, add a `.env.example`
file containing placeholder values.

### 5. Run the application

Start the backend from the `Backend` folder using the start script
defined in its `package.json`, for example:

``` bash
npm run dev
```

Start the frontend from the `Project` folder using the script defined in
its `package.json`, for example:

``` bash
npm run dev
```

If your `package.json` uses different script names, use those instead.
Keep both servers running while testing the application.

## API Overview

The backend exposes REST API endpoints used by the frontend. Add the
implemented routes here before submission:

  -----------------------------------------------------------------------
  Method                  Endpoint                Purpose
  ----------------------- ----------------------- -----------------------
  `GET` / `POST` / `PUT`  `[actual endpoint]`     `[what it does]`
  / `DELETE`                                      

  -----------------------------------------------------------------------

Only list endpoints that exist in the code.

## Validation and Error Handling

Document the validations and error-handling behaviour that are actually
implemented, such as required-field checks, invalid input responses,
database error handling, and consistent API status codes.

-   \[Add verified validation and error-handling details.\]

## Testing

The main workflows should be tested through the application and/or API
client. Record the checks you have personally completed:

-   \[Workflow or API tested\] --- \[result\]
-   \[Workflow or API tested\] --- \[result\]
-   \[Database operation tested\] --- \[result\]

## Screenshots / Demo

Add screenshots to a folder such as `screenshots/` and link them here.
If the application is deployed, add the live link.

-   **Live application:** \[Add deployment URL, if available\]
-   **Screenshots:** \[Add screenshot links or embed images here\]
-   **Demo video:** \[Add link, if available\]

## Known Limitations

-   \[Mention any remaining bugs, incomplete features, or setup
    requirements.\]
-   If there are no known limitations after testing, state that clearly.
## AI Development Experience --- Code0

During the development of SkillBridge, I used the Code0 VS Code extension to assist with different development tasks.

1. **Task:** Reviewing and improving backend API routes.  
   **How it helped:** Code0 suggested improvements in API structure and request handling.  
   **My verification:** I reviewed the suggested changes and tested the API endpoints using Postman.  
   **Outcome:** Improved API handling and cleaner backend code.

2. **Task:** Improving React components and frontend code.  
   **How it helped:** Code0 suggested improvements to component structure and code readability.  
   **My verification:** I checked the updated components and tested the frontend functionality.  
   **Outcome:** Better code organisation and maintainability.

3. **Task:** Debugging frontend and backend integration.  
   **How it helped:** Code0 helped identify potential issues in API communication and suggested fixes.  
   **My verification:** I checked the API responses and tested the connected frontend features.  
   **Outcome:** Improved communication between the frontend and backend.

## Author

Lucky Thakur