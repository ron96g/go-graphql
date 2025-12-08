import { TeamsView } from "./components/TeamsView";

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-gray-900">
            GraphQL Demo
          </h1>
          <p className="text-sm text-gray-500">
            Teams, Applications & Subscriptions
          </p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <TeamsView />
      </main>
    </div>
  );
}

export default App;
