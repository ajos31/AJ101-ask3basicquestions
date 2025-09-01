# InsightPro Business Solutions

A sophisticated business-oriented web application that provides personalized profile management and custom business insights collection for enterprise clients.

## Features

- User registration and login with email/password
- Secure password hashing using bcrypt
- SQLite database for storing users and responses
- Session-based authentication
- Professional profile collection system:
  1. Companion Name (Personal identifier)
  2. Origin City (Geographic reference)
  3. Preferred Color (Personal preference)
  4. Family Reference (Security verification)
  5. Custom Business Insights (Unlimited personalized questions and responses)
- Automatic logout after saving responses
- Display previous responses on subsequent logins
- Option to update responses

## Setup Instructions

1. **Install Node.js** (if not already installed) from [nodejs.org](https://nodejs.org/)

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the application**:
   ```bash
   npm start
   ```

4. **Open your browser** and go to `http://localhost:3000`

## Development

For development with auto-restart:
```bash
npm run dev
```

## How the App Works

1. **Registration/Login**: Users can register with email and password. Passwords are securely hashed using bcrypt.

2. **First Time Users**: After login, new users are directed to answer the three questions.

3. **Returning Users**: Users who have previously answered questions will see their last responses and can choose to update them or logout.

4. **Questions Form**: Collects pet name, birth city, favorite color, mother's name, and unlimited custom user-defined questions with answers. Users can add/remove custom questions dynamically.

5. **Auto Logout**: After saving responses, users are automatically logged out.

6. **Database**: Uses SQLite to store user credentials and responses securely.

## Database

The app uses SQLite database (`users.db`) with three tables:
- `users`: stores email and hashed passwords
- `user_responses`: stores user answers to the four fixed questions
- `custom_questions`: stores unlimited user-defined questions and answers (linked by user_id)

## Security Features

- Passwords are hashed using bcrypt
- Session-based authentication
- SQL injection protection through parameterized queries
- Basic input validation

## File Structure

```
├── server.js              # Main Express server
├── package.json           # Dependencies and scripts
├── users.db               # SQLite database (created automatically)
├── public/
│   ├── login.html         # Login page
│   ├── register.html      # Registration page
│   ├── dashboard.html     # User dashboard
│   ├── questions.html     # Questions form
│   └── styles.css         # CSS styles
└── README.md              # This file
```

The application is intentionally basic with minimal styling and straightforward functionality. The database will be created automatically when you first run the application.
