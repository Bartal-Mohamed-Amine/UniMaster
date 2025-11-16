# UniMaster Backend Architecture

## System Architecture

### Technology Stack
- **Backend Framework**: Node.js + Express.js
- **Database**: PostgreSQL (primary) + Redis (caching)
- **Authentication**: JWT (JSON Web Tokens)
- **File Storage**: Multer + AWS S3 / Local Storage
- **Real-time**: Socket.io (WebSocket)
- **AI Integration**: OpenAI API + Custom ML Models
- **Email Service**: Nodemailer
- **Validation**: Joi / Express-validator
- **Security**: Helmet, CORS, Rate Limiting

### Project Structure
```
/mnt/okcomputer/output/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   ├── auth.js
│   │   │   ├── server.js
│   │   │   └── socket.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── userController.js
│   │   │   ├── courseController.js
│   │   │   ├── quizController.js
│   │   │   ├── aiController.js
│   │   │   └── adminController.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Course.js
│   │   │   ├── Quiz.js
│   │   │   ├── Question.js
│   │   │   ├── Submission.js
│   │   │   └── Achievement.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── userRoutes.js
│   │   │   ├── courseRoutes.js
│   │   │   ├── quizRoutes.js
│   │   │   ├── aiRoutes.js
│   │   │   └── adminRoutes.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   ├── validationMiddleware.js
│   │   │   ├── errorMiddleware.js
│   │   │   └── uploadMiddleware.js
│   │   ├── services/
│   │   │   ├── aiService.js
│   │   │   ├── emailService.js
│   │   │   ├── notificationService.js
│   │   │   └── analyticsService.js
│   │   ├── utils/
│   │   │   ├── helpers.js
│   │   │   ├── validators.js
│   │   │   └── generators.js
│   │   └── app.js
│   ├── package.json
│   ├── .env.example
│   └── server.js
├── frontend/
│   └── (existing files)
└── shared/
    └── constants.js
```

## Database Schema

### Users Table
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    student_id VARCHAR(50) UNIQUE,
    role VARCHAR(20) DEFAULT 'student', -- student, teacher, admin
    major VARCHAR(100),
    year_level INTEGER,
    gpa DECIMAL(3,2) DEFAULT 0.00,
    total_credits INTEGER DEFAULT 0,
    study_streak INTEGER DEFAULT 0,
    profile_picture VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    email_verified BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Courses Table
```sql
CREATE TABLE courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_code VARCHAR(20) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructor_id UUID REFERENCES users(id),
    credits INTEGER NOT NULL,
    semester VARCHAR(20) NOT NULL,
    year INTEGER NOT NULL,
    department VARCHAR(100),
    difficulty_level VARCHAR(20), -- beginner, intermediate, advanced
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Enrollments Table
```sql
CREATE TABLE enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES users(id),
    course_id UUID REFERENCES courses(id),
    enrollment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    progress_percentage INTEGER DEFAULT 0,
    current_grade VARCHAR(5) DEFAULT 'N/A',
    final_grade VARCHAR(5),
    status VARCHAR(20) DEFAULT 'active', -- active, completed, dropped
    UNIQUE(student_id, course_id)
);
```

### Quizzes Table
```sql
CREATE TABLE quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,
    time_limit INTEGER, -- in minutes
    total_questions INTEGER NOT NULL,
    total_marks INTEGER NOT NULL,
    passing_marks INTEGER DEFAULT 0,
    difficulty_level VARCHAR(20),
    quiz_type VARCHAR(20) DEFAULT 'practice', -- practice, graded, timed
    is_published BOOLEAN DEFAULT false,
    scheduled_date TIMESTAMP,
    due_date TIMESTAMP,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Questions Table
```sql
CREATE TABLE questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID REFERENCES quizzes(id),
    question_type VARCHAR(20) NOT NULL, -- multiple_choice, true_false, short_answer, essay
    question_text TEXT NOT NULL,
    options JSONB, -- for multiple choice questions
    correct_answer TEXT NOT NULL,
    explanation TEXT,
    marks INTEGER DEFAULT 1,
    difficulty VARCHAR(20), -- easy, medium, hard
    order_index INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Quiz Attempts Table
```sql
CREATE TABLE quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES users(id),
    quiz_id UUID REFERENCES quizzes(id),
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP,
    total_time INTEGER, -- in seconds
    score INTEGER DEFAULT 0,
    percentage DECIMAL(5,2) DEFAULT 0.00,
    is_completed BOOLEAN DEFAULT false,
    answers JSONB, -- student's answers
    ip_address INET,
    user_agent TEXT
);
```

### Course Materials Table
```sql
CREATE TABLE course_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses(id),
    uploaded_by UUID REFERENCES users(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    file_type VARCHAR(50), -- pdf, video, doc, etc.
    file_url VARCHAR(500) NOT NULL,
    file_size BIGINT,
    category VARCHAR(50), -- lecture, assignment, reading, etc.
    is_public BOOLEAN DEFAULT true,
    download_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Assignments Table
```sql
CREATE TABLE assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID REFERENCES courses(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    instructions TEXT,
    total_marks INTEGER DEFAULT 100,
    due_date TIMESTAMP NOT NULL,
    allow_late_submission BOOLEAN DEFAULT false,
    late_penalty_percentage INTEGER DEFAULT 0,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Submissions Table
```sql
CREATE TABLE submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES assignments(id),
    student_id UUID REFERENCES users(id),
    submission_text TEXT,
    file_urls JSONB, -- array of file URLs
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_late BOOLEAN DEFAULT false,
    grade DECIMAL(5,2),
    feedback TEXT,
    graded_by UUID REFERENCES users(id),
    graded_at TIMESTAMP
);
```

### Achievements Table
```sql
CREATE TABLE achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    icon VARCHAR(100),
    category VARCHAR(50), -- academic, social, participation
    requirement_type VARCHAR(50), -- quiz_score, streak, courses_completed, etc.
    requirement_value INTEGER,
    points INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### User Achievements Table
```sql
CREATE TABLE user_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    achievement_id UUID REFERENCES achievements(id),
    earned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    progress_data JSONB, -- tracking progress towards achievement
    UNIQUE(user_id, achievement_id)
);
```

### Notifications Table
```sql
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    type VARCHAR(50) NOT NULL, -- quiz_reminder, grade_posted, etc.
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    data JSONB, -- additional notification data
    is_read BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Chat Messages Table
```sql
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id),
    message_type VARCHAR(20) DEFAULT 'user', -- user, ai
    message_text TEXT NOT NULL,
    context TEXT, -- context for AI responses
    response_data JSONB, -- AI response metadata
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## API Endpoints

### Authentication Routes
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/forgot-password` - Password reset request
- `POST /api/auth/reset-password` - Password reset
- `GET /api/auth/verify-email` - Email verification

### User Routes
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `GET /api/users/dashboard` - Get dashboard data
- `GET /api/users/achievements` - Get user achievements
- `GET /api/users/notifications` - Get user notifications
- `PUT /api/users/notifications/:id/read` - Mark notification as read

### Course Routes
- `GET /api/courses` - Get all courses
- `GET /api/courses/:id` - Get course details
- `POST /api/courses` - Create new course (teacher/admin)
- `PUT /api/courses/:id` - Update course (teacher/admin)
- `DELETE /api/courses/:id` - Delete course (admin)
- `POST /api/courses/:id/enroll` - Enroll in course
- `GET /api/courses/:id/materials` - Get course materials
- `POST /api/courses/:id/materials` - Upload course material
- `GET /api/courses/:id/assignments` - Get course assignments
- `POST /api/courses/:id/assignments` - Create assignment

### Quiz Routes
- `GET /api/quizzes` - Get available quizzes
- `GET /api/quizzes/:id` - Get quiz details
- `POST /api/quizzes` - Create quiz (teacher/admin)
- `PUT /api/quizzes/:id` - Update quiz (teacher/admin)
- `DELETE /api/quizzes/:id` - Delete quiz (admin)
- `POST /api/quizzes/:id/start` - Start quiz attempt
- `POST /api/quizzes/:id/submit` - Submit quiz answers
- `GET /api/quizzes/:id/results` - Get quiz results
- `GET /api/quizzes/history` - Get quiz history

### AI Routes
- `POST /api/ai/chat` - Send message to AI assistant
- `POST /api/ai/summarize` - Summarize document
- `POST /api/ai/generate-quiz` - Generate quiz from content
- `POST /api/ai/explain` - Get explanation for topic
- `GET /api/ai/history` - Get AI chat history

### Admin Routes
- `GET /api/admin/users` - Get all users
- `GET /api/admin/analytics` - Get system analytics
- `GET /api/admin/courses` - Get all courses with details
- `POST /api/admin/courses` - Create course as admin
- `PUT /api/admin/users/:id` - Update user (admin)
- `DELETE /api/admin/users/:id` - Delete user (admin)

## Features Implementation

### Authentication System
- JWT-based authentication with refresh tokens
- Email verification and password reset
- Role-based access control (student, teacher, admin)
- Secure password hashing with bcrypt

### AI Integration
- OpenAI API integration for chat functionality
- Document summarization and question generation
- Context-aware responses based on course content
- Rate limiting and usage tracking

### Real-time Features
- WebSocket connections for live updates
- Real-time quiz progress tracking
- Live notifications for grades and announcements
- Chat messaging system

### File Management
- Secure file upload with Multer
- Support for multiple file types (PDF, DOC, video)
- File validation and virus scanning
- Integration with cloud storage (AWS S3)

### Analytics and Reporting
- Comprehensive analytics dashboard
- Student performance tracking
- Course effectiveness analysis
- Exportable reports and transcripts

### Notification System
- Email notifications for important events
- In-app notification center
- Real-time push notifications
- Customizable notification preferences

## Security Features
- Input validation and sanitization
- SQL injection prevention with parameterized queries
- XSS protection with content security policy
- Rate limiting and DDoS protection
- HTTPS enforcement
- Secure file upload validation
- Audit logging for all actions

## Performance Optimizations
- Database indexing for fast queries
- Redis caching for frequently accessed data
- Image optimization and compression
- Lazy loading for large datasets
- CDN integration for static assets
- Database connection pooling

This backend architecture provides a robust, scalable, and secure foundation for the UniMaster educational platform, supporting all the advanced features outlined in the original design while maintaining high performance and security standards.