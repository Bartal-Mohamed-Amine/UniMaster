// UniMaster Smart University Management App - Main JavaScript
// Advanced interactive functionality with animations and AI simulation

class UniMasterApp {
    constructor() {
        this.currentPage = this.getCurrentPage();
        this.userData = this.loadUserData();
        this.aiResponses = this.initializeAIResponses();
        this.quizData = this.initializeQuizData();
        this.courseData = this.initializeCourseData();
        this.init();
    }

    init() {
        this.initializeAnimations();
        this.setupEventListeners();
        this.initializePageSpecificFeatures();
        this.startBackgroundAnimations();
    }

    getCurrentPage() {
        const path = window.location.pathname;
        if (path.includes('courses.html')) return 'courses';
        if (path.includes('quiz.html')) return 'quiz';
        if (path.includes('profile.html')) return 'profile';
        return 'dashboard';
    }

    // ============================================================================
    // AI ASSISTANT FUNCTIONALITY
    // ============================================================================

    initializeAIResponses() {
        return {
            greetings: [
                "Hello! I'm your AI teaching assistant. How can I help you learn today?",
                "Hi there! Ready to explore some amazing educational content together?",
                "Welcome to UniMaster! I'm here to make your learning journey more effective."
            ],
            explanations: {
                'calculus': 'Calculus is the mathematical study of continuous change. It consists of two main branches: differential calculus (rates of change and slopes of curves) and integral calculus (accumulation of quantities and areas under curves).',
                'machine learning': 'Machine learning is a subset of artificial intelligence that enables systems to learn and improve from experience without being explicitly programmed. It uses algorithms to identify patterns in data and make decisions.',
                'quantum physics': 'Quantum physics is the branch of science that studies the behavior of matter and energy at the atomic and subatomic level. It reveals that energy is quantized and particles can exist in multiple states simultaneously.',
                'programming': 'Programming is the process of creating instructions that computers can follow to perform specific tasks. It involves writing code in programming languages to solve problems and create applications.'
            },
            summaries: {
                'pdf': 'This document provides a comprehensive overview of the subject matter, covering key concepts, practical applications, and theoretical foundations. The main topics include introduction to core principles, advanced methodologies, real-world examples, and future developments.',
                'lecture': 'The lecture covers essential concepts including fundamental theories, practical applications, case studies, and problem-solving techniques. Key takeaways include understanding core principles and their real-world implementations.'
            }
        };
    }

    simulateAIResponse(userMessage) {
        const lowerMessage = userMessage.toLowerCase();
        
        if (lowerMessage.includes('explain')) {
            for (const [key, explanation] of Object.entries(this.aiResponses.explanations)) {
                if (lowerMessage.includes(key)) {
                    return explanation;
                }
            }
        }
        
        if (lowerMessage.includes('summarize')) {
            return this.aiResponses.summaries.pdf;
        }
        
        if (lowerMessage.includes('quiz')) {
            return 'I can generate a quiz for you! What subject would you like to focus on? I have questions available for Computer Science, Mathematics, Physics, and Literature.';
        }
        
        if (lowerMessage.includes('hello') || lowerMessage.includes('hi')) {
            return this.aiResponses.greetings[Math.floor(Math.random() * this.aiResponses.greetings.length)];
        }
        
        return "That's an interesting question! I'm here to help with explanations, summaries, quiz generation, and answering your academic questions. What specific topic would you like to explore?";
    }

    // ============================================================================
    // QUIZ SYSTEM FUNCTIONALITY
    // ============================================================================

    initializeQuizData() {
        return {
            computerScience: [
                {
                    question: "What is the time complexity of binary search?",
                    options: ["O(n)", "O(log n)", "O(n²)", "O(1)"],
                    correct: 1,
                    explanation: "Binary search has O(log n) time complexity because it halves the search space with each comparison."
                },
                {
                    question: "Which data structure uses LIFO (Last In, First Out)?",
                    options: ["Queue", "Stack", "Tree", "Graph"],
                    correct: 1,
                    explanation: "A Stack is a LIFO data structure where the last element added is the first one removed."
                },
                {
                    question: "What does HTTP stand for?",
                    options: ["HyperText Transfer Protocol", "High Tech Transfer Protocol", "Home Tool Transfer Protocol", "Hyperlink Text Transfer Protocol"],
                    correct: 0,
                    explanation: "HTTP stands for HyperText Transfer Protocol, the foundation of data communication for the World Wide Web."
                }
            ],
            mathematics: [
                {
                    question: "What is the derivative of x²?",
                    options: ["x", "2x", "x²", "2"],
                    correct: 1,
                    explanation: "Using the power rule, the derivative of x² is 2x."
                },
                {
                    question: "What is the value of π (pi) to two decimal places?",
                    options: ["3.14", "3.41", "3.12", "3.16"],
                    correct: 0,
                    explanation: "π is approximately 3.14159, so to two decimal places it's 3.14."
                },
                {
                    question: "What is the integral of 1/x?",
                    options: ["ln|x| + C", "1/x² + C", "x + C", "e^x + C"],
                    correct: 0,
                    explanation: "The integral of 1/x is ln|x| + C, where C is the constant of integration."
                }
            ],
            physics: [
                {
                    question: "What is Newton's First Law of Motion?",
                    options: ["F = ma", "Every action has an equal and opposite reaction", "An object at rest stays at rest", "Energy cannot be created or destroyed"],
                    correct: 2,
                    explanation: "Newton's First Law states that an object at rest stays at rest and an object in motion stays in motion unless acted upon by an external force."
                },
                {
                    question: "What is the speed of light in vacuum?",
                    options: ["299,792,458 m/s", "300,000,000 m/s", "299,000,000 m/s", "301,000,000 m/s"],
                    correct: 0,
                    explanation: "The speed of light in vacuum is exactly 299,792,458 meters per second."
                }
            ]
        };
    }

    // ============================================================================
    // COURSE DATA
    // ============================================================================

    initializeCourseData() {
        return {
            courses: [
                {
                    id: 1,
                    title: "Introduction to Computer Science",
                    instructor: "Dr. Sarah Johnson",
                    semester: "Fall 2024",
                    progress: 75,
                    grade: "A-",
                    credits: 3,
                    description: "Fundamental concepts of programming and computer science",
                    materials: 24,
                    assignments: 8
                },
                {
                    id: 2,
                    title: "Calculus II",
                    instructor: "Prof. Michael Chen",
                    semester: "Fall 2024",
                    progress: 60,
                    grade: "B+",
                    credits: 4,
                    description: "Advanced calculus concepts including integration techniques",
                    materials: 18,
                    assignments: 6
                },
                {
                    id: 3,
                    title: "Physics: Mechanics",
                    instructor: "Dr. Emily Rodriguez",
                    semester: "Fall 2024",
                    progress: 85,
                    grade: "A",
                    credits: 4,
                    description: "Classical mechanics and thermodynamics",
                    materials: 30,
                    assignments: 10
                },
                {
                    id: 4,
                    title: "World Literature",
                    instructor: "Prof. David Williams",
                    semester: "Fall 2024",
                    progress: 45,
                    grade: "B",
                    credits: 3,
                    description: "Exploration of global literary traditions",
                    materials: 15,
                    assignments: 5
                },
                {
                    id: 5,
                    title: "Machine Learning Fundamentals",
                    instructor: "Dr. Alex Thompson",
                    semester: "Spring 2025",
                    progress: 0,
                    grade: "Not Started",
                    credits: 3,
                    description: "Introduction to machine learning algorithms and applications",
                    materials: 0,
                    assignments: 0
                },
                {
                    id: 6,
                    title: "Organic Chemistry",
                    instructor: "Dr. Lisa Park",
                    semester: "Spring 2025",
                    progress: 0,
                    grade: "Not Started",
                    credits: 4,
                    description: "Structure and reactions of organic compounds",
                    materials: 0,
                    assignments: 0
                }
            ]
        };
    }

    // ============================================================================
    // ANIMATION SYSTEM
    // ============================================================================

    initializeAnimations() {
        // Initialize Anime.js animations
        if (typeof anime !== 'undefined') {
            this.setupScrollAnimations();
            this.setupHoverAnimations();
        }

        // Initialize Typed.js for hero text
        if (typeof Typed !== 'undefined') {
            this.initializeTypedText();
        }

        // Initialize background effects
        this.initializeBackgroundEffects();
    }

    setupScrollAnimations() {
        // Animate elements on scroll
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    anime({
                        targets: entry.target,
                        opacity: [0, 1],
                        translateY: [30, 0],
                        duration: 800,
                        easing: 'easeOutQuart'
                    });
                }
            });
        }, observerOptions);

        // Observe all animated elements
        document.querySelectorAll('.animate-on-scroll').forEach(el => {
            observer.observe(el);
        });
    }

    setupHoverAnimations() {
        // Card hover animations
        document.querySelectorAll('.card-hover').forEach(card => {
            card.addEventListener('mouseenter', () => {
                anime({
                    targets: card,
                    scale: 1.05,
                    boxShadow: '0 20px 40px rgba(45, 76, 200, 0.2)',
                    duration: 300,
                    easing: 'easeOutQuart'
                });
            });

            card.addEventListener('mouseleave', () => {
                anime({
                    targets: card,
                    scale: 1,
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)',
                    duration: 300,
                    easing: 'easeOutQuart'
                });
            });
        });
    }

    initializeTypedText() {
        const heroText = document.querySelector('#hero-typed-text');
        if (heroText) {
            new Typed('#hero-typed-text', {
                strings: [
                    'Smart University Management',
                    'AI-Powered Learning',
                    'Next-Gen Education Platform'
                ],
                typeSpeed: 50,
                backSpeed: 30,
                backDelay: 2000,
                loop: true,
                showCursor: true,
                cursorChar: '|'
            });
        }
    }

    initializeBackgroundEffects() {
        // Aurora gradient animation
        this.createAuroraEffect();
    }

    createAuroraEffect() {
        const canvas = document.querySelector('#aurora-canvas');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        let time = 0;
        
        const animate = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            // Create aurora effect
            const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            gradient.addColorStop(0, `rgba(45, 76, 200, ${0.1 + Math.sin(time) * 0.05})`);
            gradient.addColorStop(0.5, `rgba(245, 194, 87, ${0.05 + Math.cos(time * 0.5) * 0.03})`);
            gradient.addColorStop(1, `rgba(66, 195, 195, ${0.08 + Math.sin(time * 0.7) * 0.04})`);
            
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            time += 0.01;
            requestAnimationFrame(animate);
        };
        
        animate();
    }

    // ============================================================================
    // EVENT LISTENERS
    // ============================================================================

    setupEventListeners() {
        // Navigation
        this.setupNavigation();
        
        // AI Assistant
        this.setupAIAssistant();
        
        // Quiz functionality
        this.setupQuizSystem();
        
        // Course management
        this.setupCourseManagement();
        
        // Responsive menu
        this.setupResponsiveMenu();
    }

    setupNavigation() {
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                // Update active state
                document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
                e.target.classList.add('active');
            });
        });
    }

    setupAIAssistant() {
        const chatInput = document.querySelector('#ai-chat-input');
        const sendButton = document.querySelector('#ai-send-button');
        const chatMessages = document.querySelector('#ai-chat-messages');
        const quickActions = document.querySelectorAll('.ai-quick-action');

        if (sendButton && chatInput) {
            sendButton.addEventListener('click', () => this.sendAIMessage());
            chatInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.sendAIMessage();
            });
        }

        quickActions.forEach(action => {
            action.addEventListener('click', (e) => {
                const actionText = e.target.textContent;
                this.handleQuickAction(actionText);
            });
        });
    }

    setupQuizSystem() {
        const startQuizButtons = document.querySelectorAll('.start-quiz');
        const quizOptions = document.querySelectorAll('.quiz-option');
        const nextQuestionButton = document.querySelector('#next-question');

        startQuizButtons.forEach(button => {
            button.addEventListener('click', (e) => {
                const subject = e.target.dataset.subject;
                this.startQuiz(subject);
            });
        });

        quizOptions.forEach(option => {
            option.addEventListener('click', (e) => {
                this.selectQuizAnswer(e.target);
            });
        });

        if (nextQuestionButton) {
            nextQuestionButton.addEventListener('click', () => {
                this.nextQuestion();
            });
        }
    }

    setupCourseManagement() {
        const courseFilters = document.querySelectorAll('.course-filter');
        const searchInput = document.querySelector('#course-search');

        courseFilters.forEach(filter => {
            filter.addEventListener('click', (e) => {
                const filterType = e.target.dataset.filter;
                this.filterCourses(filterType);
            });
        });

        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchCourses(e.target.value);
            });
        }
    }

    setupResponsiveMenu() {
        const menuToggle = document.querySelector('#mobile-menu-toggle');
        const mobileMenu = document.querySelector('#mobile-menu');

        if (menuToggle && mobileMenu) {
            menuToggle.addEventListener('click', () => {
                mobileMenu.classList.toggle('hidden');
            });
        }
    }

    // ============================================================================
    // AI ASSISTANT METHODS
    // ============================================================================

    sendAIMessage() {
        const input = document.querySelector('#ai-chat-input');
        const messagesContainer = document.querySelector('#ai-chat-messages');
        
        if (!input || !messagesContainer || !input.value.trim()) return;

        const userMessage = input.value.trim();
        this.addChatMessage('user', userMessage);
        input.value = '';

        // Simulate AI typing
        this.showAITyping();
        
        setTimeout(() => {
            const aiResponse = this.simulateAIResponse(userMessage);
            this.hideAITyping();
            this.addChatMessage('ai', aiResponse);
        }, 1500);
    }

    addChatMessage(sender, message) {
        const messagesContainer = document.querySelector('#ai-chat-messages');
        if (!messagesContainer) return;

        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${sender}-message mb-4 p-3 rounded-lg max-w-xs ${sender === 'user' ? 'bg-blue-100 ml-auto' : 'bg-gray-100'}`;
        
        const messageText = document.createElement('p');
        messageText.className = 'text-sm';
        messageText.textContent = message;
        
        messageDiv.appendChild(messageText);
        messagesContainer.appendChild(messageDiv);
        
        // Scroll to bottom
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
        
        // Animate message appearance
        if (typeof anime !== 'undefined') {
            anime({
                targets: messageDiv,
                opacity: [0, 1],
                translateY: [20, 0],
                duration: 500,
                easing: 'easeOutQuart'
            });
        }
    }

    showAITyping() {
        const messagesContainer = document.querySelector('#ai-chat-messages');
        if (!messagesContainer) return;

        const typingDiv = document.createElement('div');
        typingDiv.id = 'ai-typing';
        typingDiv.className = 'chat-message ai-message mb-4 p-3 rounded-lg max-w-xs bg-gray-100';
        typingDiv.innerHTML = `
            <div class="flex items-center space-x-2">
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 0.1s"></div>
                <div class="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style="animation-delay: 0.2s"></div>
            </div>
        `;
        
        messagesContainer.appendChild(typingDiv);
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    hideAITyping() {
        const typingDiv = document.querySelector('#ai-typing');
        if (typingDiv) {
            typingDiv.remove();
        }
    }

    handleQuickAction(actionText) {
        const input = document.querySelector('#ai-chat-input');
        if (!input) return;

        let message = '';
        switch(actionText) {
            case 'Explain this':
                message = 'Can you explain a complex topic for me?';
                break;
            case 'Summarize file':
                message = 'Can you summarize a document for me?';
                break;
            case 'Generate quiz':
                message = 'Can you generate a quiz for my studies?';
                break;
            case 'Ask anything':
                message = 'I have a question about my studies';
                break;
        }
        
        input.value = message;
        this.sendAIMessage();
    }

    // ============================================================================
    // QUIZ SYSTEM METHODS
    // ============================================================================

    startQuiz(subject) {
        this.currentQuiz = {
            subject: subject,
            questions: this.quizData[subject] || [],
            currentQuestion: 0,
            score: 0,
            answers: []
        };

        this.displayQuestion();
        this.startQuizTimer();
    }

    displayQuestion() {
        const quiz = this.currentQuiz;
        if (!quiz || quiz.currentQuestion >= quiz.questions.length) {
            this.finishQuiz();
            return;
        }

        const question = quiz.questions[quiz.currentQuestion];
        const questionElement = document.querySelector('#quiz-question');
        const optionsContainer = document.querySelector('#quiz-options');
        const progressElement = document.querySelector('#quiz-progress');

        if (questionElement) questionElement.textContent = question.question;
        if (progressElement) {
            progressElement.textContent = `Question ${quiz.currentQuestion + 1} of ${quiz.questions.length}`;
        }

        if (optionsContainer) {
            optionsContainer.innerHTML = '';
            question.options.forEach((option, index) => {
                const optionDiv = document.createElement('div');
                optionDiv.className = 'quiz-option p-4 border rounded-lg cursor-pointer hover:bg-blue-50 transition-colors';
                optionDiv.dataset.index = index;
                optionDiv.innerHTML = `
                    <span class="font-medium">${String.fromCharCode(65 + index)}.</span> ${option}
                `;
                optionDiv.addEventListener('click', (e) => this.selectQuizAnswer(e.target));
                optionsContainer.appendChild(optionDiv);
            });
        }
    }

    selectQuizAnswer(optionElement) {
        // Remove previous selections
        document.querySelectorAll('.quiz-option').forEach(opt => {
            opt.classList.remove('bg-blue-100', 'border-blue-500');
        });

        // Highlight selected option
        optionElement.classList.add('bg-blue-100', 'border-blue-500');
        
        const selectedIndex = parseInt(optionElement.dataset.index);
        this.currentQuiz.selectedAnswer = selectedIndex;

        // Enable next button
        const nextButton = document.querySelector('#next-question');
        if (nextButton) {
            nextButton.disabled = false;
            nextButton.classList.remove('opacity-50');
        }
    }

    nextQuestion() {
        const quiz = this.currentQuiz;
        const question = quiz.questions[quiz.currentQuestion];
        
        // Check answer
        if (quiz.selectedAnswer === question.correct) {
            quiz.score++;
        }
        
        quiz.answers.push({
            questionIndex: quiz.currentQuestion,
            selectedAnswer: quiz.selectedAnswer,
            correct: quiz.selectedAnswer === question.correct
        });

        quiz.currentQuestion++;
        quiz.selectedAnswer = null;
        
        // Reset next button
        const nextButton = document.querySelector('#next-question');
        if (nextButton) {
            nextButton.disabled = true;
            nextButton.classList.add('opacity-50');
        }

        this.displayQuestion();
    }

    finishQuiz() {
        const quiz = this.currentQuiz;
        const percentage = Math.round((quiz.score / quiz.questions.length) * 100);
        
        // Show results
        const resultsHTML = `
            <div class="text-center py-8">
                <h3 class="text-2xl font-bold text-gray-800 mb-4">Quiz Complete!</h3>
                <div class="bg-white rounded-lg p-6 shadow-lg">
                    <div class="text-4xl font-bold text-blue-600 mb-2">${percentage}%</div>
                    <div class="text-gray-600 mb-4">You scored ${quiz.score} out of ${quiz.questions.length}</div>
                    <button onclick="location.reload()" class="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors">
                        Take Another Quiz
                    </button>
                </div>
            </div>
        `;

        const quizContainer = document.querySelector('#quiz-container');
        if (quizContainer) {
            quizContainer.innerHTML = resultsHTML;
        }

        // Save results
        this.saveQuizResult(quiz.subject, percentage);
    }

    startQuizTimer() {
        let timeLeft = 300; // 5 minutes
        const timerElement = document.querySelector('#quiz-timer');
        
        const timer = setInterval(() => {
            const minutes = Math.floor(timeLeft / 60);
            const seconds = timeLeft % 60;
            
            if (timerElement) {
                timerElement.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
            }
            
            if (timeLeft <= 0) {
                clearInterval(timer);
                this.finishQuiz();
            }
            
            timeLeft--;
        }, 1000);
    }

    // ============================================================================
    // COURSE MANAGEMENT METHODS
    // ============================================================================

    filterCourses(filterType) {
        const courses = document.querySelectorAll('.course-card');
        
        courses.forEach(course => {
            const courseType = course.dataset.type;
            if (filterType === 'all' || courseType === filterType) {
                course.style.display = 'block';
                if (typeof anime !== 'undefined') {
                    anime({
                        targets: course,
                        opacity: [0, 1],
                        scale: [0.8, 1],
                        duration: 500,
                        easing: 'easeOutQuart'
                    });
                }
            } else {
                course.style.display = 'none';
            }
        });
    }

    searchCourses(searchTerm) {
        const courses = document.querySelectorAll('.course-card');
        const term = searchTerm.toLowerCase();
        
        courses.forEach(course => {
            const title = course.querySelector('.course-title').textContent.toLowerCase();
            const instructor = course.querySelector('.course-instructor').textContent.toLowerCase();
            
            if (title.includes(term) || instructor.includes(term)) {
                course.style.display = 'block';
            } else {
                course.style.display = 'none';
            }
        });
    }

    // ============================================================================
    // DATA PERSISTENCE
    // ============================================================================

    loadUserData() {
        const saved = localStorage.getItem('unimaster-user-data');
        return saved ? JSON.parse(saved) : {
            name: 'Student',
            gpa: 3.7,
            credits: 45,
            completedCourses: 12,
            achievements: ['First Quiz Complete', 'Course Master', 'Study Streak'],
            quizScores: {}
        };
    }

    saveUserData() {
        localStorage.setItem('unimaster-user-data', JSON.stringify(this.userData));
    }

    saveQuizResult(subject, score) {
        if (!this.userData.quizScores) {
            this.userData.quizScores = {};
        }
        
        if (!this.userData.quizScores[subject]) {
            this.userData.quizScores[subject] = [];
        }
        
        this.userData.quizScores[subject].push({
            score: score,
            date: new Date().toISOString()
        });
        
        this.saveUserData();
    }

    // ============================================================================
    // PAGE-SPECIFIC INITIALIZATION
    // ============================================================================

    initializePageSpecificFeatures() {
        switch(this.currentPage) {
            case 'dashboard':
                this.initializeDashboard();
                break;
            case 'courses':
                this.initializeCourses();
                break;
            case 'quiz':
                this.initializeQuiz();
                break;
            case 'profile':
                this.initializeProfile();
                break;
        }
    }

    initializeDashboard() {
        // Initialize dashboard widgets
        this.updateDashboardStats();
        this.initializeQuickActions();
    }

    initializeCourses() {
        // Render course cards
        this.renderCourseCards();
    }

    initializeQuiz() {
        // Setup quiz interface
        this.setupQuizInterface();
    }

    initializeProfile() {
        // Initialize profile analytics
        this.renderProfileCharts();
    }

    updateDashboardStats() {
        // Update user statistics
        const statsElements = {
            gpa: document.querySelector('#user-gpa'),
            credits: document.querySelector('#user-credits'),
            courses: document.querySelector('#user-courses')
        };

        Object.entries(statsElements).forEach(([key, element]) => {
            if (element && this.userData[key]) {
                element.textContent = this.userData[key];
            }
        });
    }

    initializeQuickActions() {
        // Setup quick action buttons
        const quickActions = document.querySelectorAll('.quick-action');
        quickActions.forEach(action => {
            action.addEventListener('click', (e) => {
                const actionType = e.target.dataset.action;
                this.handleQuickAction(actionType);
            });
        });
    }

    renderCourseCards() {
        const container = document.querySelector('#courses-container');
        if (!container) return;

        container.innerHTML = this.courseData.courses.map(course => `
            <div class="course-card card-hover bg-white rounded-lg shadow-md p-6 mb-4" data-type="${course.progress > 0 ? 'current' : 'upcoming'}">
                <div class="flex justify-between items-start mb-4">
                    <h3 class="course-title text-lg font-semibold text-gray-800">${course.title}</h3>
                    <span class="text-sm text-gray-500">${course.credits} credits</span>
                </div>
                <p class="course-instructor text-gray-600 mb-2">${course.instructor}</p>
                <p class="text-sm text-gray-500 mb-4">${course.description}</p>
                <div class="flex justify-between items-center mb-4">
                    <span class="text-sm text-gray-500">${course.semester}</span>
                    <span class="font-medium ${course.grade === 'A' || course.grade === 'A-' ? 'text-green-600' : 'text-gray-600'}">${course.grade}</span>
                </div>
                <div class="mb-4">
                    <div class="flex justify-between text-sm text-gray-600 mb-1">
                        <span>Progress</span>
                        <span>${course.progress}%</span>
                    </div>
                    <div class="w-full bg-gray-200 rounded-full h-2">
                        <div class="bg-blue-600 h-2 rounded-full transition-all duration-500" style="width: ${course.progress}%"></div>
                    </div>
                </div>
                <div class="flex justify-between text-sm text-gray-500">
                    <span>${course.materials} materials</span>
                    <span>${course.assignments} assignments</span>
                </div>
            </div>
        `).join('');
    }

    setupQuizInterface() {
        // Initialize quiz selection interface
        const quizSubjects = document.querySelector('#quiz-subjects');
        if (quizSubjects) {
            quizSubjects.innerHTML = Object.keys(this.quizData).map(subject => `
                <div class="quiz-subject-card card-hover bg-white rounded-lg shadow-md p-6 cursor-pointer" data-subject="${subject}">
                    <h3 class="text-lg font-semibold text-gray-800 capitalize mb-2">${subject}</h3>
                    <p class="text-gray-600 mb-4">${this.quizData[subject].length} questions available</p>
                    <button class="start-quiz bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors" data-subject="${subject}">
                        Start Quiz
                    </button>
                </div>
            `).join('');
        }
    }

    renderProfileCharts() {
        // Initialize ECharts for profile analytics
        if (typeof echarts !== 'undefined') {
            this.renderPerformanceChart();
            this.renderSubjectChart();
            this.renderProgressChart();
        }
    }

    renderPerformanceChart() {
        const chartContainer = document.querySelector('#performance-chart');
        if (!chartContainer) return;

        const chart = echarts.init(chartContainer);
        const option = {
            title: {
                text: 'Academic Performance',
                textStyle: { color: '#2D4CC8' }
            },
            tooltip: { trigger: 'axis' },
            xAxis: {
                type: 'category',
                data: ['Fall 2023', 'Spring 2024', 'Summer 2024', 'Fall 2024']
            },
            yAxis: { type: 'value', min: 0, max: 4 },
            series: [{
                data: [3.5, 3.7, 3.8, 3.7],
                type: 'line',
                smooth: true,
                itemStyle: { color: '#2D4CC8' },
                areaStyle: { color: 'rgba(45, 76, 200, 0.1)' }
            }]
        };
        
        chart.setOption(option);
    }

    renderSubjectChart() {
        const chartContainer = document.querySelector('#subject-chart');
        if (!chartContainer) return;

        const chart = echarts.init(chartContainer);
        const option = {
            title: {
                text: 'Subject Performance',
                textStyle: { color: '#2D4CC8' }
            },
            tooltip: { trigger: 'item' },
            series: [{
                type: 'pie',
                radius: '50%',
                data: [
                    { value: 3.7, name: 'Computer Science' },
                    { value: 3.5, name: 'Mathematics' },
                    { value: 3.9, name: 'Physics' },
                    { value: 3.3, name: 'Literature' }
                ],
                itemStyle: {
                    color: function(params) {
                        const colors = ['#2D4CC8', '#F5C257', '#42C3C3', '#0F1A30'];
                        return colors[params.dataIndex];
                    }
                }
            }]
        };
        
        chart.setOption(option);
    }

    renderProgressChart() {
        const chartContainer = document.querySelector('#progress-chart');
        if (!chartContainer) return;

        const chart = echarts.init(chartContainer);
        const option = {
            title: {
                text: 'Learning Progress',
                textStyle: { color: '#2D4CC8' }
            },
            tooltip: { trigger: 'axis' },
            xAxis: {
                type: 'category',
                data: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6']
            },
            yAxis: { type: 'value', min: 0, max: 100 },
            series: [{
                data: [20, 35, 50, 65, 75, 85],
                type: 'bar',
                itemStyle: { color: '#42C3C3' }
            }]
        };
        
        chart.setOption(option);
    }

    // ============================================================================
    // BACKGROUND ANIMATIONS
    // ============================================================================

    startBackgroundAnimations() {
        // Start continuous background animations
        this.animateProgressBars();
        this.animateCounters();
    }

    animateProgressBars() {
        const progressBars = document.querySelectorAll('.progress-bar');
        progressBars.forEach(bar => {
            const targetWidth = bar.dataset.progress || '0';
            if (typeof anime !== 'undefined') {
                anime({
                    targets: bar,
                    width: targetWidth + '%',
                    duration: 1500,
                    easing: 'easeOutQuart',
                    delay: Math.random() * 500
                });
            }
        });
    }

    animateCounters() {
        const counters = document.querySelectorAll('.counter');
        counters.forEach(counter => {
            const target = parseInt(counter.dataset.target || '0');
            const duration = 2000;
            
            if (typeof anime !== 'undefined') {
                anime({
                    targets: { value: 0 },
                    value: target,
                    duration: duration,
                    easing: 'easeOutQuart',
                    update: function(anim) {
                        counter.textContent = Math.round(anim.animatables[0].target.value);
                    }
                });
            }
        });
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.uniMasterApp = new UniMasterApp();
});

// Utility functions for global use
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 ${
        type === 'success' ? 'bg-green-500 text-white' :
        type === 'error' ? 'bg-red-500 text-white' :
        'bg-blue-500 text-white'
    }`;
    notification.textContent = message;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}