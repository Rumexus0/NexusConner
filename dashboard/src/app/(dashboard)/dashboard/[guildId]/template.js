'use client';

export default function DashboardTemplate({ children }) {
  return (
    <div className="animate-pageTransition">
      {children}
    </div>
  );
}
