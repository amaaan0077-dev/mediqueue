"use client";

import { useState } from "react";

export default function StaffPage() {
  const [message, setMessage] = useState("");

  return (
    <main className="min-h-screen bg-[#050b0d] text-white p-8">
      <div className="mx-auto max-w-6xl">

        <h1 className="text-3xl font-bold">
          MediQueue Staff Dashboard
        </h1>

        <p className="mt-2 text-gray-400">
          Manage hospital tokens and queue.
        </p>

        <div className="mt-8 rounded-2xl border border-gray-800 bg-[#101518] p-8">

          <h2 className="text-xl font-semibold">
            Queue Management
          </h2>

          <p className="mt-2 text-gray-400">
            Staff can call the next waiting token.
          </p>

          <button
            type="button"
            onClick={() => setMessage("Staff dashboard is working.")}
            className="mt-6 rounded-xl bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-700"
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
