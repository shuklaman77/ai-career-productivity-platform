"use client";

import { useEffect, useState } from "react";

const API_URL = "http://localhost:5000";

type Task = {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  goalId: number;
};

type Goal = {
  id: number;
  title: string;
  description: string | null;
  targetDate: string | null;
  completed: boolean;
};

type User = {
  id: number;
  name: string;
  email: string;
};

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Record<number, Task[]>>({});

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetDate, setTargetDate] = useState("");

  const [taskTitle, setTaskTitle] = useState<Record<number, string>>({});
  const [taskDescription, setTaskDescription] = useState<
    Record<number, string>
  >({});

  const [loading, setLoading] = useState(true);
  const [creatingGoal, setCreatingGoal] = useState(false);
  const [creatingTask, setCreatingTask] = useState<number | null>(null);

  const [aiLoading, setAiLoading] = useState(false);
  const [recommendation, setRecommendation] = useState("");
  const [aiError, setAiError] = useState("");

  // =====================================================
  // LOAD USER + GOALS
  // =====================================================

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (!token) {
      window.location.href = "/login";
      return;
    }

    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (error) {
        console.error("Invalid user data:", error);
      }
    }

    fetchGoals();
  }, []);

  // =====================================================
  // FETCH GOALS
  // =====================================================

  const fetchGoals = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        window.location.href = "/login";
        return;
      }

      const response = await fetch(`${API_URL}/api/goals`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
        return;
      }

      if (!response.ok) {
        console.error(data);
        return;
      }

      const fetchedGoals: Goal[] = data.goals || data;

      setGoals(fetchedGoals);

      // Load tasks for every goal
      for (const goal of fetchedGoals) {
        fetchTasks(goal.id);
      }
    } catch (error) {
      console.error("Fetch goals error:", error);
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // FETCH TASKS
  // =====================================================

  const fetchTasks = async (goalId: number) => {
    try {
      const token = localStorage.getItem("token");

      if (!token) return;

      const response = await fetch(
        `${API_URL}/api/goals/${goalId}/tasks`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        console.error("Fetch tasks error:", data);
        return;
      }

      setTasks((previous) => ({
        ...previous,
        [goalId]: data.tasks || data,
      }));
    } catch (error) {
      console.error("Fetch tasks error:", error);
    }
  };

  // =====================================================
  // CREATE GOAL
  // =====================================================

  const createGoal = async () => {
    if (!title.trim() || !description.trim() || !targetDate) {
      alert("Please fill all goal fields.");
      return;
    }

    try {
      setCreatingGoal(true);

      const token = localStorage.getItem("token");

      const response = await fetch(`${API_URL}/api/goals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          targetDate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to create goal.");
        return;
      }

      setTitle("");
      setDescription("");
      setTargetDate("");

      await fetchGoals();
    } catch (error) {
      console.error("Create goal error:", error);
      alert("Unable to create goal.");
    } finally {
      setCreatingGoal(false);
    }
  };

  // =====================================================
  // COMPLETE / INCOMPLETE GOAL
  // =====================================================

  const toggleGoal = async (goal: Goal) => {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/goals/${goal.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            completed: !goal.completed,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to update goal.");
        return;
      }

      await fetchGoals();
    } catch (error) {
      console.error("Update goal error:", error);
      alert("Unable to update goal.");
    }
  };

  // =====================================================
  // DELETE GOAL
  // =====================================================

  const deleteGoal = async (id: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this goal?"
    );

    if (!confirmed) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/goals/${id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to delete goal.");
        return;
      }

      setTasks((previous) => {
        const updated = { ...previous };
        delete updated[id];
        return updated;
      });

      await fetchGoals();
    } catch (error) {
      console.error("Delete goal error:", error);
      alert("Unable to delete goal.");
    }
  };

  // =====================================================
  // CREATE TASK
  // =====================================================

  const createTask = async (goalId: number) => {
    const titleValue = taskTitle[goalId]?.trim();

    if (!titleValue) {
      alert("Please enter a task title.");
      return;
    }

    try {
      setCreatingTask(goalId);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/goals/${goalId}/tasks`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: titleValue,
            description:
              taskDescription[goalId]?.trim() || "",
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to create task.");
        return;
      }

      setTaskTitle((previous) => ({
        ...previous,
        [goalId]: "",
      }));

      setTaskDescription((previous) => ({
        ...previous,
        [goalId]: "",
      }));

      await fetchTasks(goalId);
    } catch (error) {
      console.error("Create task error:", error);
      alert("Unable to create task.");
    } finally {
      setCreatingTask(null);
    }
  };

  // =====================================================
  // COMPLETE / INCOMPLETE TASK
  // =====================================================

  const toggleTask = async (task: Task) => {
    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/tasks/${task.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            completed: !task.completed,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to update task.");
        return;
      }

      await fetchTasks(task.goalId);
    } catch (error) {
      console.error("Update task error:", error);
      alert("Unable to update task.");
    }
  };

  // =====================================================
  // DELETE TASK
  // =====================================================

  const deleteTask = async (task: Task) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API_URL}/api/tasks/${task.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to delete task.");
        return;
      }

      await fetchTasks(task.goalId);
    } catch (error) {
      console.error("Delete task error:", error);
      alert("Unable to delete task.");
    }
  };

  // =====================================================
  // AI RECOMMENDATIONS
  // =====================================================

  const getAIRecommendations = async () => {
    setAiLoading(true);
    setAiError("");
    setRecommendation("");

    try {
      const completedGoals = goals.filter(
        (goal) => goal.completed
      ).length;

      const totalGoals = goals.length;

      const progress =
        totalGoals === 0
          ? 0
          : Math.round(
              (completedGoals / totalGoals) * 100
            );

      if (goals.length === 0) {
        setRecommendation(
          `🤖 AI Career & Productivity Recommendation

📊 YOUR PROGRESS
Total goals: 0
Completed: 0
Progress: 0%

🎯 PRIORITY
Create your first career or learning goal.

📌 WHAT YOU SHOULD DO TODAY
Choose one specific goal and break it into 2–3 small tasks.

⏱️ PRODUCTIVITY TIP
Start with a focused 30–60 minute session.

🚀 MOTIVATION
Small consistent actions create big results.`
        );

        return;
      }

      const incompleteGoals = goals.filter(
        (goal) => !goal.completed
      );

      const priorityGoal =
        incompleteGoals.length > 0
          ? incompleteGoals[0]
          : goals[0];

      const priorityTasks =
        tasks[priorityGoal.id] || [];

      const completedTasks = priorityTasks.filter(
        (task) => task.completed
      ).length;

      const totalTasks = priorityTasks.length;

      let daysRemaining = "";

      if (priorityGoal.targetDate) {
        const today = new Date();
        const target = new Date(
          priorityGoal.targetDate
        );

        const difference =
          target.getTime() - today.getTime();

        const days = Math.ceil(
          difference /
            (1000 * 60 * 60 * 24)
        );

        if (days > 0) {
          daysRemaining = `📅 You have approximately ${days} days remaining.`;
        } else if (days === 0) {
          daysRemaining =
            "📅 Your target date is today. Focus on completing the remaining work.";
        } else {
          daysRemaining =
            "⚠️ This goal is past its target date. Consider updating the deadline.";
        }
      }

      let taskAdvice =
        "Create 2–3 small tasks for this goal.";

      if (totalTasks > 0 && completedTasks < totalTasks) {
        taskAdvice = `You have completed ${completedTasks} of ${totalTasks} tasks. Finish the next incomplete task before starting something new.`;
      }

      setRecommendation(
        `🤖 AI Career & Productivity Recommendation

📊 YOUR PROGRESS
Total goals: ${totalGoals}
Completed: ${completedGoals}
Progress: ${progress}%

🎯 PRIORITY GOAL
${priorityGoal.title}

${daysRemaining}

📌 WHAT YOU SHOULD DO TODAY
${taskAdvice}

For "${priorityGoal.title}", spend at least 60 focused minutes today. Break the work into small tasks and complete them one by one.

⏱️ PRODUCTIVITY TIP
Use focused study sessions. Avoid switching between multiple topics during one session.

💡 NEXT STEP
Work on "${priorityGoal.title}" first. After completing today's task, review your progress and decide the next small step.

🚀 MOTIVATION
Consistency beats intensity. A small amount of focused work every day can create major progress over time.`
      );
    } catch (error) {
      console.error(
        "AI recommendation error:",
        error
      );

      setAiError(
        "Unable to generate recommendation."
      );
    } finally {
      setAiLoading(false);
    }
  };

  // =====================================================
  // LOGOUT
  // =====================================================

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    window.location.href = "/login";
  };

  // =====================================================
  // STATISTICS
  // =====================================================

  const totalGoals = goals.length;

  const completedGoals = goals.filter(
    (goal) => goal.completed
  ).length;

  const progress =
    totalGoals === 0
      ? 0
      : Math.round(
          (completedGoals / totalGoals) * 100
        );

  const allTasks = Object.values(tasks).flat();

  const totalTasks = allTasks.length;

  const completedTasks = allTasks.filter(
    (task) => task.completed
  ).length;

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Arial, sans-serif",
          background: "#f5f7fb",
        }}
      >
        <h2>Loading dashboard...</h2>
      </main>
    );
  }

  // =====================================================
  // UI
  // =====================================================

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f5f7fb",
        padding: "30px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1100px",
          margin: "0 auto",
        }}
      >
        {/* HEADER */}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "30px",
            gap: "20px",
          }}
        >
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: "30px",
              }}
            >
              AI Career Productivity Platform 🚀
            </h1>

            <p
              style={{
                color: "#666",
                marginTop: "8px",
              }}
            >
              Welcome, {user?.name || "Aman"}!
            </p>
          </div>

          <button
            onClick={logout}
            style={{
              padding: "10px 18px",
              background: "#dc2626",
              color: "white",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            Logout
          </button>
        </div>

        {/* STAT CARDS */}

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(200px, 1fr))",
            gap: "20px",
            marginBottom: "30px",
          }}
        >
          <StatCard
            title="Total Goals"
            value={totalGoals}
            icon="🎯"
          />

          <StatCard
            title="Completed Goals"
            value={completedGoals}
            icon="✅"
          />

          <StatCard
            title="Goal Progress"
            value={`${progress}%`}
            icon="📊"
          />

          <StatCard
            title="Completed Tasks"
            value={`${completedTasks}/${totalTasks}`}
            icon="☑️"
          />
        </div>

        {/* CREATE GOAL */}

        <div
          style={{
            background: "white",
            padding: "25px",
            borderRadius: "14px",
            boxShadow:
              "0 4px 20px rgba(0,0,0,0.06)",
            marginBottom: "30px",
          }}
        >
          <h2 style={{ marginTop: 0 }}>
            Create New Goal 🎯
          </h2>

          <input
            type="text"
            placeholder="Goal title"
            value={title}
            onChange={(event) =>
              setTitle(event.target.value)
            }
            style={inputStyle}
          />

          <textarea
            placeholder="Goal description"
            value={description}
            onChange={(event) =>
              setDescription(event.target.value)
            }
            rows={4}
            style={{
              ...inputStyle,
              resize: "vertical",
            }}
          />

          <label
            style={{
              display: "block",
              marginBottom: "8px",
              fontWeight: "bold",
            }}
          >
            Target Date
          </label>

          <input
            type="date"
            value={targetDate}
            onChange={(event) =>
              setTargetDate(event.target.value)
            }
            style={{
              padding: "12px",
              marginBottom: "15px",
              border: "1px solid #ddd",
              borderRadius: "8px",
            }}
          />

          <br />

          <button
            onClick={createGoal}
            disabled={creatingGoal}
            style={{
              ...primaryButton,
              background: creatingGoal
                ? "#6b7280"
                : "#111827",
              cursor: creatingGoal
                ? "not-allowed"
                : "pointer",
            }}
          >
            {creatingGoal
              ? "Creating..."
              : "Create Goal"}
          </button>
        </div>

        {/* GOALS */}

        <div
          style={{
            background: "white",
            padding: "25px",
            borderRadius: "14px",
            boxShadow:
              "0 4px 20px rgba(0,0,0,0.06)",
            marginBottom: "30px",
          }}
        >
          <h2 style={{ marginTop: 0 }}>
            Your Goals 📋
          </h2>

          {goals.length === 0 ? (
            <p style={{ color: "#666" }}>
              No goals yet. Create your first goal above.
            </p>
          ) : (
            goals.map((goal) => {
              const goalTasks =
                tasks[goal.id] || [];

              const goalCompletedTasks =
                goalTasks.filter(
                  (task) => task.completed
                ).length;

              const goalTaskProgress =
                goalTasks.length === 0
                  ? 0
                  : Math.round(
                      (goalCompletedTasks /
                        goalTasks.length) *
                        100
                    );

              return (
                <div
                  key={goal.id}
                  style={{
                    border:
                      "1px solid #e5e7eb",
                    padding: "20px",
                    borderRadius: "12px",
                    marginBottom: "20px",
                    background: goal.completed
                      ? "#f0fdf4"
                      : "white",
                  }}
                >
                  {/* GOAL HEADER */}

                  <div
                    style={{
                      display: "flex",
                      justifyContent:
                        "space-between",
                      alignItems: "flex-start",
                      gap: "15px",
                    }}
                  >
                    <div>
                      <h3
                        style={{
                          marginTop: 0,
                          textDecoration:
                            goal.completed
                              ? "line-through"
                              : "none",
                        }}
                      >
                        {goal.title}
                      </h3>

                      <p
                        style={{
                          color: "#666",
                        }}
                      >
                        {goal.description}
                      </p>

                      <p>
                        <strong>
                          Target:
                        </strong>{" "}
                        {goal.targetDate
                          ? new Date(
                              goal.targetDate
                            ).toLocaleDateString()
                          : "No target date"}
                      </p>
                    </div>

                    <span
                      style={{
                        padding:
                          "6px 10px",
                        borderRadius: "20px",
                        background:
                          goal.completed
                            ? "#dcfce7"
                            : "#fef3c7",
                        color:
                          goal.completed
                            ? "#166534"
                            : "#92400e",
                        fontSize: "13px",
                        fontWeight:
                          "bold",
                        whiteSpace:
                          "nowrap",
                      }}
                    >
                      {goal.completed
                        ? "Completed"
                        : "In Progress"}
                    </span>
                  </div>

                  {/* GOAL BUTTONS */}

                  <div
                    style={{
                      marginBottom:
                        "20px",
                    }}
                  >
                    <button
                      onClick={() =>
                        toggleGoal(goal)
                      }
                      style={{
                        ...smallButton,
                        background:
                          goal.completed
                            ? "#f59e0b"
                            : "#16a34a",
                      }}
                    >
                      {goal.completed
                        ? "Mark Incomplete"
                        : "Complete Goal"}
                    </button>

                    <button
                      onClick={() =>
                        deleteGoal(
                          goal.id
                        )
                      }
                      style={{
                        ...smallButton,
                        background:
                          "#dc2626",
                      }}
                    >
                      Delete Goal
                    </button>
                  </div>

                  {/* TASK PROGRESS */}

                  <div
                    style={{
                      marginBottom:
                        "20px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        marginBottom:
                          "7px",
                        fontSize: "14px",
                      }}
                    >
                      <strong>
                        Task Progress
                      </strong>

                      <span>
                        {goalCompletedTasks}/
                        {goalTasks.length}{" "}
                        tasks
                      </span>
                    </div>

                    <div
                      style={{
                        width: "100%",
                        height: "9px",
                        background:
                          "#e5e7eb",
                        borderRadius:
                          "20px",
                        overflow:
                          "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${goalTaskProgress}%`,
                          height:
                            "100%",
                          background:
                            "#16a34a",
                          borderRadius:
                            "20px",
                          transition:
                            "width 0.3s",
                        }}
                      />
                    </div>

                    <p
                      style={{
                        fontSize:
                          "13px",
                        color:
                          "#666",
                        marginBottom:
                          0,
                      }}
                    >
                      {goalTaskProgress}%
                      complete
                    </p>
                  </div>

                  {/* TASK SECTION */}

                  <div
                    style={{
                      borderTop:
                        "1px solid #e5e7eb",
                      paddingTop:
                        "20px",
                    }}
                  >
                    <h4
                      style={{
                        marginTop: 0,
                        fontSize:
                          "18px",
                      }}
                    >
                      📝 Tasks
                    </h4>

                    {goalTasks.length ===
                    0 ? (
                      <p
                        style={{
                          color:
                            "#777",
                          fontSize:
                            "14px",
                        }}
                      >
                        No tasks yet.
                        Add your
                        first task
                        below.
                      </p>
                    ) : (
                      <div>
                        {goalTasks.map(
                          (task) => (
                            <div
                              key={
                                task.id
                              }
                              style={{
                                display:
                                  "flex",
                                justifyContent:
                                  "space-between",
                                alignItems:
                                  "center",
                                gap: "15px",
                                padding:
                                  "12px",
                                marginBottom:
                                  "10px",
                                border:
                                  "1px solid #e5e7eb",
                                borderRadius:
                                  "8px",
                                background:
                                  task.completed
                                    ? "#f0fdf4"
                                    : "#fafafa",
                              }}
                            >
                              <div
                                style={{
                                  display:
                                    "flex",
                                  alignItems:
                                    "flex-start",
                                  gap: "10px",
                                  flex: 1,
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={
                                    task.completed
                                  }
                                  onChange={() =>
                                    toggleTask(
                                      task
                                    )
                                  }
                                  style={{
                                    marginTop:
                                      "4px",
                                    width:
                                      "17px",
                                    height:
                                      "17px",
                                    cursor:
                                      "pointer",
                                  }}
                                />

                                <div>
                                  <div
                                    style={{
                                      fontWeight:
                                        "bold",
                                      textDecoration:
                                        task.completed
                                          ? "line-through"
                                          : "none",
                                    }}
                                  >
                                    {
                                      task.title
                                    }
                                  </div>

                                  {task.description && (
                                    <div
                                      style={{
                                        color:
                                          "#666",
                                        fontSize:
                                          "13px",
                                        marginTop:
                                          "4px",
                                      }}
                                    >
                                      {
                                        task.description
                                      }
                                    </div>
                                  )}
                                </div>
                              </div>

                              <button
                                onClick={() =>
                                  deleteTask(
                                    task
                                  )
                                }
                                style={{
                                  border:
                                    "none",
                                  background:
                                    "transparent",
                                  color:
                                    "#dc2626",
                                  cursor:
                                    "pointer",
                                  fontWeight:
                                    "bold",
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          )
                        )}
                      </div>
                    )}

                    {/* ADD TASK */}

                    <div
                      style={{
                        background:
                          "#f8fafc",
                        padding:
                          "15px",
                        borderRadius:
                          "10px",
                        marginTop:
                          "15px",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Task title"
                        value={
                          taskTitle[
                            goal.id
                          ] || ""
                        }
                        onChange={(
                          event
                        ) =>
                          setTaskTitle(
                            (
                              previous
                            ) => ({
                              ...previous,
                              [goal.id]:
                                event
                                  .target
                                  .value,
                            })
                          )
                        }
                        style={{
                          ...inputStyle,
                          background:
                            "white",
                        }}
                      />

                      <input
                        type="text"
                        placeholder="Task description (optional)"
                        value={
                          taskDescription[
                            goal.id
                          ] || ""
                        }
                        onChange={(
                          event
                        ) =>
                          setTaskDescription(
                            (
                              previous
                            ) => ({
                              ...previous,
                              [goal.id]:
                                event
                                  .target
                                  .value,
                            })
                          )
                        }
                        style={{
                          ...inputStyle,
                          background:
                            "white",
                        }}
                      />

                      <button
                        onClick={() =>
                          createTask(
                            goal.id
                          )
                        }
                        disabled={
                          creatingTask ===
                          goal.id
                        }
                        style={{
                          ...smallButton,
                          background:
                            creatingTask ===
                            goal.id
                              ? "#6b7280"
                              : "#2563eb",
                          cursor:
                            creatingTask ===
                            goal.id
                              ? "not-allowed"
                              : "pointer",
                        }}
                      >
                        {creatingTask ===
                        goal.id
                          ? "Adding..."
                          : "➕ Add Task"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* AI RECOMMENDATIONS */}

        <div
          style={{
            background: "white",
            padding: "25px",
            borderRadius: "14px",
            boxShadow:
              "0 4px 20px rgba(0,0,0,0.06)",
            marginBottom: "30px",
          }}
        >
          <h2
            style={{
              marginTop: 0,
              marginBottom: "10px",
            }}
          >
            🤖 AI Career Recommendations
          </h2>

          <p
            style={{
              color: "#666",
              lineHeight: "1.6",
            }}
          >
            Get personalized career and
            productivity recommendations
            based on your goals, tasks and
            progress.
          </p>

          <button
            onClick={
              getAIRecommendations
            }
            disabled={aiLoading}
            style={{
              ...primaryButton,
              background: aiLoading
                ? "#6b7280"
                : "#111827",
              cursor: aiLoading
                ? "not-allowed"
                : "pointer",
            }}
          >
            {aiLoading
              ? "🤖 Generating..."
              : "✨ Get AI Recommendations"}
          </button>

          {aiError && (
            <div
              style={{
                marginTop: "20px",
                padding: "15px",
                background: "#fee2e2",
                color: "#991b1b",
                borderRadius: "8px",
              }}
            >
              {aiError}
            </div>
          )}

          {recommendation && (
            <div
              style={{
                marginTop: "20px",
                padding: "20px",
                background: "#f8fafc",
                border:
                  "1px solid #e2e8f0",
                borderRadius: "10px",
                lineHeight: "1.7",
                whiteSpace: "pre-wrap",
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                }}
              >
                💡 Your AI Recommendation
              </h3>

              <p
                style={{
                  marginBottom: 0,
                }}
              >
                {recommendation}
              </p>
            </div>
          )}
        </div>

        {/* FOOTER */}

        <div
          style={{
            textAlign: "center",
            color: "#777",
            padding: "20px",
            fontSize: "14px",
          }}
        >
          🚀 AI Career Productivity Platform
          <br />
          Build goals. Complete tasks. Grow
          consistently.
        </div>
      </div>
    </main>
  );
}

// =====================================================
// REUSABLE STAT CARD
// =====================================================

function StatCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon: string;
}) {
  return (
    <div
      style={{
        background: "white",
        padding: "25px",
        borderRadius: "14px",
        boxShadow:
          "0 4px 20px rgba(0,0,0,0.06)",
      }}
    >
      <div
        style={{
          fontSize: "25px",
          marginBottom: "8px",
        }}
      >
        {icon}
      </div>

      <p
        style={{
          color: "#666",
          margin: 0,
        }}
      >
        {title}
      </p>

      <h2
        style={{
          fontSize: "32px",
          marginBottom: 0,
        }}
      >
        {value}
      </h2>
    </div>
  );
}

// =====================================================
// STYLES
// =====================================================

const inputStyle = {
  width: "100%",
  padding: "12px",
  marginBottom: "12px",
  border: "1px solid #ddd",
  borderRadius: "8px",
  boxSizing: "border-box" as const,
};

const primaryButton = {
  padding: "12px 20px",
  color: "white",
  border: "none",
  borderRadius: "8px",
  fontWeight: "bold",
  fontSize: "15px",
};

const smallButton = {
  padding: "8px 14px",
  color: "white",
  border: "none",
  borderRadius: "7px",
  cursor: "pointer",
  marginRight: "8px",
  marginBottom: "8px",
  fontWeight: "bold",
};