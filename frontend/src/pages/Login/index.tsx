import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePocketBase } from "@/hooks/usePocketBase";
import {
  Paper,
  TextInput,
  PasswordInput,
  Button,
  Title,
  Text,
  Alert,
} from "@mantine/core";
import classes from "./Login.module.css";
import LynxLogo from "@/components/LynxLogo";
import { usePageTitle } from "@/hooks/usePageTitle";

const Login = () => {
  usePageTitle("Login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { pb } = usePocketBase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    try {
      await pb.collection("users").authWithPassword(username, password, {
        autoRefreshThreshold: 30 * 60,
      });
      navigate("/");
    } catch (error) {
      console.error("Login failed:", error);
      setError("Login failed. Please check your credentials and try again.");
    }
  };

  return (
    <div className={classes.wrapper}>
      <Paper className={classes.form} radius={0}>
        <div className={classes.brand}>
          <LynxLogo />
          <span className={classes.wordmark}>Lynx</span>
        </div>

        <div className={classes.content}>
          <Title order={1} className={classes.title}>
            Welcome back
          </Title>
          <Text className={classes.subtitle}>
            Sign in to pick up where you left off.
          </Text>

          <form onSubmit={handleSubmit}>
            {error && (
              <Alert color="red" title="Login Failed" mb="md">
                {error}
              </Alert>
            )}

            <TextInput
              label="Username"
              placeholder="lynx"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              size="md"
            />
            <PasswordInput
              label="Password"
              placeholder="Your password"
              mt="md"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              size="md"
            />
            <Button type="submit" fullWidth mt="xl" size="md">
              Login
            </Button>
          </form>
        </div>

        <Text className={classes.footnote}>
          Don&apos;t have an account? Contact your administrator.
        </Text>
      </Paper>
    </div>
  );
};

export default Login;
