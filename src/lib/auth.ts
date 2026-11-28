const API =
  import.meta.env.VITE_API_URL ||
  "https://support-ticket-dashboard.onrender.com";

const TOKEN_KEY = "supportAuthToken";
const USER_KEY = "supportUser";

async function request(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Authentication request failed");
  }

  return data;
}

export const authClient = {
  signUp: {
    email: async ({
      name,
      email,
      password,
    }: {
      name: string;
      email: string;
      password: string;
    }) => {
      try {
        const data = await request("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password }),
        });

        return { data, error: null };
      } catch (error) {
        return { data: null, error };
      }
    },
  },

  signIn: {
    email: async ({
      email,
      password,
    }: {
      email: string;
      password: string;
    }) => {
      try {
        const data = await request("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });

        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));

        return {
          data: {
            session: {
              token: data.token,
              user: data.user,
            },
            user: data.user,
          },
          error: null,
        };
      } catch (error) {
        return { data: null, error };
      }
    },
  },

  getSession: async () => {
    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {
      return { data: { session: null, user: null }, error: null };
    }

    try {
      const data = await request("/auth/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      localStorage.setItem(USER_KEY, JSON.stringify(data.user));

      return {
        data: {
          session: {
            token,
            user: data.user,
          },
            user: data.user,
        },
        error: null,
      };
    } catch (error) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);

      return { data: { session: null, user: null }, error };
    }
  },

  signOut: async () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem("gmailAuthToken");
    localStorage.removeItem("gmailConnected");
    localStorage.removeItem("gmailEmail");

    return { error: null };
  },
};
