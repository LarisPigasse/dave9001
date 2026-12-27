import { StartLayout } from "./layouts";
import { StartPage } from "./pages";

export function App() {
  // The company will come from the server, starting from the next step.
  return (
    <StartLayout>
      <StartPage company={null} />
    </StartLayout>
  );
}
