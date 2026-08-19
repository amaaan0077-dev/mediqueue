"use client";

import { useState } from "react";

export default function StaffPage() {
  const [message, setMessage] = useState("");

  return (
    <main className="min-h-screen bg-[#050b0d] text-white p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-2">
          MediQueue Staff Dashboard
        </h1>

        <p className="text-gray-400 mb-8">
          Manage the hospital queue and call the next token.
        </p>

        <div className="rounded-2xl border border-gray-800 bg-[#101518] p-8">
          <h2 className="text-xl font-semibold mb-4">
            Queue Management
          </h2>

          <button
            onClick={() => setMessage("Staff dashboard is working.")}
            className="rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-700"
          >
            Call Next Token
          </button>

          {message && (
            <p className="mt-5 text-green-400">
              {message}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}