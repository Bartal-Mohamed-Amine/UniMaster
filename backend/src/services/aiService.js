const OpenAI = require('openai');

// Created on first use, so the API still starts when no key is configured
let client;
const openai = () => {
    if (!process.env.OPENAI_API_KEY) {
        const error = new Error('AI features are disabled: OPENAI_API_KEY is not set');
        error.statusCode = 503;
        throw error;
    }
    client = client || new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return client;
};

class AIService {
    constructor() {
        this.model = process.env.AI_MODEL || 'gpt-4o-mini';
        this.maxTokens = parseInt(process.env.AI_MAX_TOKENS) || 1000;
        this.temperature = parseFloat(process.env.AI_TEMPERATURE) || 0.7;
    }

    // Generate AI response for chat
    async generateResponse(message, context = null, user = null) {
        try {
            let systemPrompt = `You are UniMaster AI, a helpful teaching assistant for university students. 
            You provide clear, accurate, and helpful educational content. 
            Always be encouraging and supportive in your responses.
            
            Guidelines:
            - Provide clear explanations
            - Use examples when helpful
            - Be encouraging and positive
            - If you don't know something, say so
            - Keep responses focused and relevant`;

            if (user) {
                systemPrompt += `\n\nUser context:\n- Name: ${user.first_name} ${user.last_name}\n- Role: ${user.role}\n- Major: ${user.major || 'Not specified'}`;
            }

            if (context) {
                systemPrompt += `\n\nAdditional context: ${context}`;
            }

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: message }
                ],
                max_tokens: this.maxTokens,
                temperature: this.temperature
            });

            const aiResponse = response.choices[0].message.content;
            
            return {
                text: aiResponse,
                metadata: {
                    model: this.model,
                    tokens_used: response.usage.total_tokens
                }
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI API Error:', error);
            throw new Error('Failed to generate AI response');
        }
    }

    // Summarize content
    async summarizeContent(content, maxLength = 300) {
        try {
            const prompt = `Please provide a concise summary of the following content in no more than ${maxLength} characters. 
            Focus on the main points and key ideas:

            Content: ${content}

            Summary:`;

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are an expert at summarizing educational content. Provide clear, concise summaries that capture the essential information.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: Math.floor(maxLength / 4), // Rough estimate
                temperature: 0.3 // Lower temperature for more consistent summaries
            });

            const summary = response.choices[0].message.content;
            
            // Extract key points
            const keyPointsPrompt = `Based on the summary above, list 3-5 key points as bullet points:`;
            const keyPointsResponse = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'Extract key points from educational content.' },
                    { role: 'user', content: prompt },
                    { role: 'assistant', content: summary },
                    { role: 'user', content: keyPointsPrompt }
                ],
                max_tokens: 200,
                temperature: 0.3
            });

            return {
                text: summary,
                keyPoints: keyPointsResponse.choices[0].message.content.split('\n').filter(point => point.trim())
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI Summarize Error:', error);
            throw new Error('Failed to summarize content');
        }
    }

    // Generate quiz from content
    async generateQuiz(content, options = {}) {
        const {
            questionCount = 5,
            questionType = 'multiple_choice',
            difficulty = 'medium'
        } = options;

        try {
            let prompt = `Based on the following educational content, generate ${questionCount} ${questionType} questions with ${difficulty} difficulty level.

Content: ${content}

Requirements:
- Each question should have 4 options (A, B, C, D) for multiple choice
- Include the correct answer for each question
- Provide a brief explanation for each answer
- Make questions relevant to the content

Format the response as JSON with the following structure:
{
  "questions": [
    {
      "question_type": "multiple_choice",
      "question_text": "Question text here",
      "options": {
        "A": "Option A",
        "B": "Option B", 
        "C": "Option C",
        "D": "Option D"
      },
      "correct_answer": "A",
      "explanation": "Explanation here",
      "marks": 1,
      "difficulty": "medium"
    }
  ]
}`;

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are an expert educational content creator. Generate high-quality quiz questions based on provided content.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: 2000,
                temperature: 0.7
            });

            const quizData = JSON.parse(response.choices[0].message.content);
            
            // Calculate estimated time (assuming 1-2 minutes per question)
            const estimatedTime = questionCount * 1.5;

            return {
                questions: quizData.questions,
                estimatedTime: Math.ceil(estimatedTime)
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI Quiz Generation Error:', error);
            throw new Error('Failed to generate quiz');
        }
    }

    // Explain topic
    async explainTopic(topic, level = 'intermediate') {
        try {
            const prompt = `Explain the topic "${topic}" at a ${level} level. 
            Provide a clear explanation with examples and make it easy to understand.
            
            Structure your response with:
            1. Main explanation
            2. 2-3 relevant examples
            3. 2-3 related topics for further study`;

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are an expert teacher who excels at explaining complex topics in simple, understandable ways.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: this.maxTokens,
                temperature: 0.6
            });

            const explanation = response.choices[0].message.content;
            
            // Extract examples and related topics
            const examplesMatch = explanation.match(/Examples?:\s*([\s\S]*?)(?=Related|$)/i);
            const relatedTopicsMatch = explanation.match(/Related Topics?:\s*([\s\S]*?)$/i);

            return {
                text: explanation,
                examples: examplesMatch ? examplesMatch[1].split('\n').filter(e => e.trim()) : [],
                relatedTopics: relatedTopicsMatch ? relatedTopicsMatch[1].split('\n').filter(t => t.trim()) : []
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI Explain Error:', error);
            throw new Error('Failed to generate explanation');
        }
    }

    // Grade essay
    async gradeEssay(essay, rubric = null, maxScore = 100) {
        try {
            let prompt = `Grade the following essay on a scale of 0-${maxScore}. 
            
Essay: ${essay}

`;

            if (rubric) {
                prompt += `Grading Rubric: ${rubric}\n\n`;
            }

            prompt += `Provide:
1. Overall score (0-${maxScore})
2. Detailed feedback on strengths and areas for improvement
3. Specific suggestions for improvement
4. Breakdown by criteria (if applicable)`;

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are an expert essay grader. Provide fair, constructive feedback that helps students improve their writing.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: 1500,
                temperature: 0.5
            });

            const gradingResponse = response.choices[0].message.content;
            
            // Extract score from response
            const scoreMatch = gradingResponse.match(/(\d+)\s*\/\s*\d+/);
            const score = scoreMatch ? parseInt(scoreMatch[1]) : 0;

            return {
                score,
                feedback: gradingResponse,
                criteria: [], // Would parse criteria from response
                suggestions: [] // Would parse suggestions from response
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI Essay Grading Error:', error);
            throw new Error('Failed to grade essay');
        }
    }

    // Generate study recommendations
    async getStudyRecommendations(options) {
        const {
            subject,
            topics,
            currentLevel,
            targetLevel,
            timeAvailable,
            user
        } = options;

        try {
            const prompt = `Create a personalized study plan for ${subject}.
            
Current Level: ${currentLevel}
Target Level: ${targetLevel}
Topics to Cover: ${topics.join(', ')}
Time Available: ${timeAvailable} hours per week

User Context:
- Major: ${user.major || 'Not specified'}
- Year Level: ${user.year_level || 'Not specified'}
- Current GPA: ${user.gpa || 'Not specified'}

Create a structured study plan with:
1. Weekly schedule breakdown
2. Topic progression from current to target level
3. Recommended resources and materials
4. Practice exercises and assessments
5. Timeline to reach target level`;

            const response = await openai().chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: 'You are an expert academic advisor who creates personalized study plans for university students.' },
                    { role: 'user', content: prompt }
                ],
                max_tokens: 2000,
                temperature: 0.6
            });

            const studyPlan = response.choices[0].message.content;

            // Calculate estimated duration
            const estimatedWeeks = Math.max(4, Math.ceil(topics.length * 2));

            return {
                studyPlan,
                estimatedDuration: `${estimatedWeeks} weeks`,
                difficultyProgression: `${currentLevel} → ${targetLevel}`,
                resources: [
                    'Recommended textbooks',
                    'Online tutorials',
                    'Practice problems',
                    'Video lectures'
                ]
            };
        } catch (error) {
            if (error.statusCode === 503) throw error;
            console.error('OpenAI Study Recommendations Error:', error);
            throw new Error('Failed to generate study recommendations');
        }
    }
}

module.exports = new AIService();