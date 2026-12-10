import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./src/services/firebaseConfig";
import { useAuthStore } from "./src/store/useAuthStore";
import Navigation from "./src/navigation"; // Your navigation container
import * as Sentry from "@sentry/react-native";

import { DialogHost } from './src/components/ui/Dialog';
// Crash reporting. Does nothing until EXPO_PUBLIC_SENTRY_DSN is set (the DSN is
// not a secret). No PII is sent by default.
const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
if (sentryDsn) {
  Sentry.init({
    dsn: sentryDsn,
    sendDefaultPii: false,
    tracesSampleRate: 0.1,
    enabled: !__DEV__,
  });
}

function App() {
  const { setUser, setLoading } = useAuthStore();

  useEffect(() => {
    // onAuthStateChanged returns an 'unsubscribe' function
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
      setLoading(false);
    });

    return unsubscribe; // Cleanup the listener on unmount
  }, []);

  return (
    <>
      <Navigation />
      <DialogHost />
    </>
  );
}

export default sentryDsn ? Sentry.wrap(App) : App;
