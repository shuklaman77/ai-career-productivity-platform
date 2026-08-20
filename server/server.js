const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");

dotenv.config();

const app = express();

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({
  adapter,
});

const PORT = process.env.PORT || 5000;

const JWT_SECRET =
  process.env.JWT_SECRET || "career-productivity-secret";

// =====================================================
// MIDDLEWARE
// =====================================================

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  })
);

app.use(express.json());

// =====================================================
// HEALTH CHECK
// =====================================================

app.get("/", (req, res) => {
  res.json({
    message: "AI Career Productivity Platform API is running 🚀",
  });
});

// =====================================================
// AUTHENTICATION MIDDLEWARE
// =====================================================

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      message: "Access token required",
    });
  }

  const parts = authHeader.split(" ");

  if (parts.length !== 2 || parts[0] !== "Bearer") {
    return res.status(401).json({
      message: "Invalid authorization format",
    });
  }

  const token = parts[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    req.user = decoded;

    next();
  } catch (error) {
    return res.status(403).json({
      message: "Invalid or expired token",
    });
  }
}

// =====================================================
// REGISTER
// =====================================================

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: {
        email: cleanEmail,
      },
    });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name: name.trim(),
        email: cleanEmail,
        password: hashedPassword,
      },
    });

    return res.status(201).json({
      message: "Registration successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Register error:", error);

    return res.status(500).json({
      message: "Registration failed",
    });
  }
});

// =====================================================
// LOGIN
// =====================================================

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: email.trim().toLowerCase(),
      },
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
      },
      JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Login failed",
    });
  }
});

// =====================================================
// CURRENT USER
// =====================================================

app.get(
  "/api/auth/me",
  authenticateToken,
  async (req, res) => {
    try {
      const user = await prisma.user.findUnique({
        where: {
          id: req.user.userId,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      if (!user) {
        return res.status(404).json({
          message: "User not found",
        });
      }

      return res.json({
        user,
      });
    } catch (error) {
      console.error("Get user error:", error);

      return res.status(500).json({
        message: "Failed to get user",
      });
    }
  }
);

// =====================================================
// GET GOALS
// =====================================================

app.get(
  "/api/goals",
  authenticateToken,
  async (req, res) => {
    try {
      const goals = await prisma.goal.findMany({
        where: {
          userId: req.user.userId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      return res.json({
        message: "Goals fetched successfully",
        goals,
      });
    } catch (error) {
      console.error("Fetch goals error:", error);

      return res.status(500).json({
        message: "Failed to fetch goals",
      });
    }
  }
);

// =====================================================
// CREATE GOAL
// =====================================================

app.post(
  "/api/goals",
  authenticateToken,
  async (req, res) => {
    try {
      const {
        title,
        description,
        targetDate,
      } = req.body;

      if (!title || !title.trim()) {
        return res.status(400).json({
          message: "Goal title is required",
        });
      }

      let parsedTargetDate = null;

      if (targetDate) {
        parsedTargetDate = new Date(targetDate);

        if (Number.isNaN(parsedTargetDate.getTime())) {
          return res.status(400).json({
            message: "Invalid target date",
          });
        }
      }

      const goal = await prisma.goal.create({
        data: {
          title: title.trim(),

          description: description
            ? description.trim()
            : null,

          targetDate: parsedTargetDate,

          userId: req.user.userId,
        },
      });

      return res.status(201).json({
        message: "Goal created successfully",
        goal,
      });
    } catch (error) {
      console.error("Create goal error:", error);

      return res.status(500).json({
        message: "Failed to create goal",
      });
    }
  }
);

// =====================================================
// UPDATE GOAL
// =====================================================

app.put(
  "/api/goals/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const goalId = Number(req.params.id);

      if (Number.isNaN(goalId)) {
        return res.status(400).json({
          message: "Invalid goal ID",
        });
      }

      const existingGoal =
        await prisma.goal.findFirst({
          where: {
            id: goalId,
            userId: req.user.userId,
          },
        });

      if (!existingGoal) {
        return res.status(404).json({
          message: "Goal not found",
        });
      }

      const {
        title,
        description,
        targetDate,
        completed,
      } = req.body;

      const data = {};

      if (title !== undefined) {
        if (!title || !title.trim()) {
          return res.status(400).json({
            message: "Goal title cannot be empty",
          });
        }

        data.title = title.trim();
      }

      if (description !== undefined) {
        data.description = description
          ? description.trim()
          : null;
      }

      if (targetDate !== undefined) {
        if (targetDate) {
          const parsedDate = new Date(targetDate);

          if (Number.isNaN(parsedDate.getTime())) {
            return res.status(400).json({
              message: "Invalid target date",
            });
          }

          data.targetDate = parsedDate;
        } else {
          data.targetDate = null;
        }
      }

      if (completed !== undefined) {
        data.completed = Boolean(completed);
      }

      const goal = await prisma.goal.update({
        where: {
          id: goalId,
        },
        data,
      });

      return res.json({
        message: "Goal updated successfully",
        goal,
      });
    } catch (error) {
      console.error("Update goal error:", error);

      return res.status(500).json({
        message: "Failed to update goal",
      });
    }
  }
);

// =====================================================
// DELETE GOAL
// =====================================================

app.delete(
  "/api/goals/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const goalId = Number(req.params.id);

      if (Number.isNaN(goalId)) {
        return res.status(400).json({
          message: "Invalid goal ID",
        });
      }

      const existingGoal =
        await prisma.goal.findFirst({
          where: {
            id: goalId,
            userId: req.user.userId,
          },
        });

      if (!existingGoal) {
        return res.status(404).json({
          message: "Goal not found",
        });
      }

      await prisma.goal.delete({
        where: {
          id: goalId,
        },
      });

      return res.json({
        message: "Goal deleted successfully",
      });
    } catch (error) {
      console.error("Delete goal error:", error);

      return res.status(500).json({
        message: "Failed to delete goal",
      });
    }
  }
);

// =====================================================
// GET TASKS FOR GOAL
// =====================================================

app.get(
  "/api/goals/:goalId/tasks",
  authenticateToken,
  async (req, res) => {
    try {
      const goalId = Number(req.params.goalId);

      if (Number.isNaN(goalId)) {
        return res.status(400).json({
          message: "Invalid goal ID",
        });
      }

      const goal =
        await prisma.goal.findFirst({
          where: {
            id: goalId,
            userId: req.user.userId,
          },
        });

      if (!goal) {
        return res.status(404).json({
          message: "Goal not found",
        });
      }

      const tasks =
        await prisma.task.findMany({
          where: {
            goalId,
          },
          orderBy: {
            createdAt: "desc",
          },
        });

      return res.json({
        message: "Tasks fetched successfully",
        tasks,
      });
    } catch (error) {
      console.error("Fetch tasks error:", error);

      return res.status(500).json({
        message: "Failed to fetch tasks",
      });
    }
  }
);

// =====================================================
// CREATE TASK
// =====================================================

app.post(
  "/api/goals/:goalId/tasks",
  authenticateToken,
  async (req, res) => {
    try {
      const goalId = Number(req.params.goalId);

      if (Number.isNaN(goalId)) {
        return res.status(400).json({
          message: "Invalid goal ID",
        });
      }

      const {
        title,
        description,
      } = req.body;

      if (!title || !title.trim()) {
        return res.status(400).json({
          message: "Task title is required",
        });
      }

      const goal =
        await prisma.goal.findFirst({
          where: {
            id: goalId,
            userId: req.user.userId,
          },
        });

      if (!goal) {
        return res.status(404).json({
          message: "Goal not found",
        });
      }

      const task =
        await prisma.task.create({
          data: {
            title: title.trim(),

            description: description
              ? description.trim()
              : null,

            goalId,
          },
        });

      return res.status(201).json({
        message: "Task created successfully",
        task,
      });
    } catch (error) {
      console.error("Create task error:", error);

      return res.status(500).json({
        message: "Failed to create task",
      });
    }
  }
);

// =====================================================
// UPDATE TASK
// =====================================================

app.put(
  "/api/tasks/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      if (Number.isNaN(taskId)) {
        return res.status(400).json({
          message: "Invalid task ID",
        });
      }

      const existingTask =
        await prisma.task.findFirst({
          where: {
            id: taskId,

            goal: {
              userId: req.user.userId,
            },
          },
        });

      if (!existingTask) {
        return res.status(404).json({
          message: "Task not found",
        });
      }

      const {
        title,
        description,
        completed,
      } = req.body;

      const data = {};

      if (title !== undefined) {
        if (!title || !title.trim()) {
          return res.status(400).json({
            message: "Task title cannot be empty",
          });
        }

        data.title = title.trim();
      }

      if (description !== undefined) {
        data.description = description
          ? description.trim()
          : null;
      }

      if (completed !== undefined) {
        data.completed = Boolean(completed);
      }

      const task =
        await prisma.task.update({
          where: {
            id: taskId,
          },
          data,
        });

      return res.json({
        message: "Task updated successfully",
        task,
      });
    } catch (error) {
      console.error("Update task error:", error);

      return res.status(500).json({
        message: "Failed to update task",
      });
    }
  }
);

// =====================================================
// DELETE TASK
// =====================================================

app.delete(
  "/api/tasks/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const taskId = Number(req.params.id);

      if (Number.isNaN(taskId)) {
        return res.status(400).json({
          message: "Invalid task ID",
        });
      }

      const existingTask =
        await prisma.task.findFirst({
          where: {
            id: taskId,

            goal: {
              userId: req.user.userId,
            },
          },
        });

      if (!existingTask) {
        return res.status(404).json({
          message: "Task not found",
        });
      }

      await prisma.task.delete({
        where: {
          id: taskId,
        },
      });

      return res.json({
        message: "Task deleted successfully",
      });
    } catch (error) {
      console.error("Delete task error:", error);

      return res.status(500).json({
        message: "Failed to delete task",
      });
    }
  }
);

// =====================================================
// FREE AI CAREER RECOMMENDATIONS
// =====================================================

app.post(
  "/api/ai/recommendations",
  authenticateToken,
  async (req, res) => {
    try {
      console.log("AI recommendations endpoint called");

      const userId = req.user.userId;

      // Get goals from database
      const goals = await prisma.goal.findMany({
        where: {
          userId,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      console.log(
        `Found ${goals.length} goals for user ${userId}`
      );

      // -------------------------------------------------
      // NO GOALS
      // -------------------------------------------------

      if (goals.length === 0) {
        return res.json({
          recommendation:
            "🎯 You don't have any goals yet.\n\n" +
            "Start by creating one clear career or learning goal. " +
            "For example, you could create a Java DSA goal, a Spring Boot goal, " +
            "or a job-preparation goal.\n\n" +
            "💡 Tip: Start with one goal and break it into small daily tasks.",
        });
      }

      // -------------------------------------------------
      // BASIC ANALYSIS
      // -------------------------------------------------

      const totalGoals = goals.length;

      const completedGoals = goals.filter(
        (goal) => goal.completed
      ).length;

      const pendingGoals = goals.filter(
        (goal) => !goal.completed
      );

      const progress = Math.round(
        (completedGoals / totalGoals) * 100
      );

      // Find most important pending goal
      let priorityGoal = pendingGoals[0];

      if (pendingGoals.length > 0) {
        const goalsWithDates = pendingGoals.filter(
          (goal) => goal.targetDate
        );

        if (goalsWithDates.length > 0) {
          goalsWithDates.sort(
            (a, b) =>
              new Date(a.targetDate).getTime() -
              new Date(b.targetDate).getTime()
          );

          priorityGoal = goalsWithDates[0];
        }
      }

      // -------------------------------------------------
      // DATE ANALYSIS
      // -------------------------------------------------

      let deadlineMessage =
        "No immediate deadline detected.";

      if (
        priorityGoal &&
        priorityGoal.targetDate
      ) {
        const today = new Date();

        const target = new Date(
          priorityGoal.targetDate
        );

        const difference =
          target.getTime() - today.getTime();

        const daysLeft = Math.ceil(
          difference / (1000 * 60 * 60 * 24)
        );

        if (daysLeft < 0) {
          deadlineMessage =
            "⚠️ This goal is already past its target date. Consider updating the deadline and creating a recovery plan.";
        } else if (daysLeft === 0) {
          deadlineMessage =
            "🔥 This goal is due today. Make it your highest priority.";
        } else if (daysLeft <= 7) {
          deadlineMessage =
            `🔥 Only ${daysLeft} day(s) remain for this goal. Focus strongly on it this week.`;
        } else if (daysLeft <= 30) {
          deadlineMessage =
            `📅 You have approximately ${daysLeft} days remaining. Maintain consistent daily progress.`;
        } else {
          deadlineMessage =
            `📅 You have approximately ${daysLeft} days remaining. Use the time to build a consistent study routine.`;
        }
      }

      // -------------------------------------------------
      // GOAL-SPECIFIC RECOMMENDATION
      // -------------------------------------------------

      let goalAdvice =
        "Break your goal into smaller daily tasks and complete one meaningful task today.";

      if (priorityGoal) {
        const title =
          priorityGoal.title.toLowerCase();

        if (
          title.includes("java") ||
          title.includes("dsa") ||
          title.includes("data structure") ||
          title.includes("algorithm")
        ) {
          goalAdvice =
            "For Java/DSA, solve 2–3 problems today. Focus on understanding the approach, then write the solution without looking at the answer. Review mistakes before starting new problems.";
        } else if (
          title.includes("spring") ||
          title.includes("boot") ||
          title.includes("backend") ||
          title.includes("api")
        ) {
          goalAdvice =
            "For Spring Boot/backend learning, build one small REST API today. Practice controller, service, repository and database flow instead of only watching tutorials.";
        } else if (
          title.includes("react") ||
          title.includes("frontend") ||
          title.includes("next")
        ) {
          goalAdvice =
            "For frontend development, build one small UI feature today and connect it to your backend API. Focus on practical implementation rather than only reading documentation.";
        } else if (
          title.includes("sql") ||
          title.includes("database") ||
          title.includes("mysql") ||
          title.includes("postgres")
        ) {
          goalAdvice =
            "Practice SQL by writing queries yourself. Focus today on joins, grouping, filtering and subqueries using a small realistic dataset.";
        } else if (
          title.includes("job") ||
          title.includes("interview") ||
          title.includes("placement")
        ) {
          goalAdvice =
            "Spend today on interview preparation: solve a few DSA problems, revise one technical topic and practice explaining one project clearly in 2–3 minutes.";
        }
      }

      // -------------------------------------------------
      // PRODUCTIVITY ADVICE
      // -------------------------------------------------

      let productivityAdvice =
        "Use a focused 60–90 minute study session, keep your phone away, and finish one clearly defined task before switching topics.";

      if (progress >= 75) {
        productivityAdvice =
          "You are making strong progress. Avoid adding too many new goals; finish the remaining goals and review what you have learned.";
      } else if (progress >= 50) {
        productivityAdvice =
          "Your progress is good. Keep a consistent daily routine and prioritize unfinished goals before creating new ones.";
      } else if (progress === 0) {
        productivityAdvice =
          "Start small. Spend 60 focused minutes today on your highest-priority goal and mark the goal complete only when the actual work is finished.";
      }

      // -------------------------------------------------
      // MOTIVATION
      // -------------------------------------------------

      let motivation =
        "🚀 Consistency beats intensity. A small amount of focused work every day can create major progress over time.";

      if (completedGoals > 0) {
        motivation =
          "🔥 You have already completed goals, so keep the momentum going. Finish the next important goal one step at a time.";
      }

      // -------------------------------------------------
      // BUILD FINAL RECOMMENDATION
      // -------------------------------------------------

      const priorityTitle =
        priorityGoal
          ? priorityGoal.title
          : "your remaining goals";

      const recommendation = `
🤖 AI Career & Productivity Recommendation

📊 YOUR PROGRESS
Total goals: ${totalGoals}
Completed: ${completedGoals}
Progress: ${progress}%

🎯 PRIORITY GOAL
${priorityTitle}

${deadlineMessage}

📌 WHAT YOU SHOULD DO TODAY
${goalAdvice}

⏱️ PRODUCTIVITY TIP
${productivityAdvice}

💡 NEXT STEP
Work on "${priorityTitle}" first. After completing today's task, review your progress and decide the next small step.

${motivation}
`.trim();

      console.log(
        "Free AI recommendation generated successfully"
      );

      return res.json({
        recommendation,
        source: "free-rule-based-ai",
        stats: {
          totalGoals,
          completedGoals,
          progress,
        },
      });
    } catch (error) {
      console.error(
        "AI recommendation error:",
        error
      );

      return res.status(500).json({
        message:
          "Failed to generate AI recommendation",
      });
    }
  }
);

// =====================================================
// 404 HANDLER
// =====================================================

app.use((req, res) => {
  return res.status(404).json({
    message: "API endpoint not found",
    path: req.originalUrl,
  });
});

// =====================================================
// ERROR HANDLER
// =====================================================

app.use(
  (error, req, res, next) => {
    console.error(
      "Unhandled server error:",
      error
    );

    return res.status(500).json({
      message: "Internal server error",
    });
  }
);

// =====================================================
// START SERVER
// =====================================================

async function startServer() {
  try {
    await prisma.$connect();

    console.log(
      "Database connected successfully"
    );

    app.listen(PORT, () => {
      console.log(
        `Server running on http://localhost:${PORT}`
      );
    });
  } catch (error) {
    console.error(
      "Failed to connect to database:",
      error
    );

    process.exit(1);
  }
}

startServer();

// =====================================================
// GRACEFUL SHUTDOWN
// =====================================================

process.on(
  "SIGINT",
  async () => {
    await prisma.$disconnect();
    process.exit(0);
  }
);

process.on(
  "SIGTERM",
  async () => {
    await prisma.$disconnect();
    process.exit(0);
  }
);
