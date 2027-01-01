// Made with Claude (AI), based on wireframes by Dawn.
import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/axios.js";
import { AuthContext } from "../context/AuthContext.jsx";

const DAY = 86_400_000;
const idOf = person => (typeof person === "string" ? person : person?._id);

// Due dates are saved as midnight UTC with no time, so read their day in UTC.
// Events and group sessions have a real time, so read their day in local time.
const dueDay = value => { const date = new Date(value); return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()); };
const localDay = value => { const date = new Date(value); return new Date(date.getFullYear(), date.getMonth(), date.getDate()); };
const daysFromToday = day => Math.round((day - localDay(Date.now())) / DAY);
const time = value => new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
const format = (day, options) => day.toLocaleDateString(undefined, options);
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

function dueLabel(days) {
  if (days < 0) return { text: `${plural(-days, "day")} late`, className: "due is-late" };
  if (days === 0) return { text: "Due today", className: "due is-soon" };
  return { text: `${plural(days, "day")} left`, className: days <= 3 ? "due is-soon" : "due" };
}

export default function Dashboard() {
  const { user } = useContext(AuthContext);
  const [data, setData] = useState({ groups: [], events: [], assignments: [] });
  const [status, setStatus] = useState("loading"); // loading, ready or error

  useEffect(() => {
    Promise.all([api.get("/groups"), api.get("/events"), api.get("/assignments")])
      .then(([groups, events, assignments]) => {
        setData({ groups: groups.data, events: events.data, assignments: assignments.data });
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  const view = useMemo(() => {
    const now = new Date();
    const includesMe = people => (people || []).some(person => idOf(person) === user?._id);
    const pending = data.assignments.filter(item => item.status !== "done").sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    const groups = data.groups.filter(group => includesMe(group.members));
    const going = data.events.filter(event => includesMe(event.attendees));
    const upcoming = data.events.filter(event => new Date(event.date) >= now).sort((a, b) => new Date(a.date) - new Date(b.date));
    const sessions = groups.flatMap(group => (group.sessions || [])
      .filter(session => session.status === "scheduled" && new Date(session.startsAt) >= now)
      .map(session => ({ ...session, group: group.name }))).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

    // Everything with a date, in one list, so the week can show it side by side.
    const dated = [
      ...pending.map(item => ({ key: item._id, kind: "deadline", title: item.title, when: "Due", day: dueDay(item.dueDate), to: "/assignments" })),
      ...sessions.map(item => ({ key: item._id || item.startsAt, kind: "session", title: item.group, when: time(item.startsAt), day: localDay(item.startsAt), to: "/groups" })),
      ...going.filter(event => new Date(event.date) >= now).map(item => ({ key: item._id, kind: "event", title: item.title, when: time(item.date), day: localDay(item.date), to: "/events" })),
    ];
    const today = localDay(now);
    const week = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index);
      return { day, items: dated.filter(item => +item.day === +day) };
    });
    return { pending, groups, going, upcoming, week, live: groups.find(group => group.meeting?.active), next: sessions[0] };
  }, [data, user?._id]);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const daysLeft = view.pending.map(item => daysFromToday(dueDay(item.dueDate)));
  const overdue = daysLeft.filter(days => days < 0).length;
  const dueThisWeek = daysLeft.filter(days => days >= 0 && days < 7).length;
  const lead = status !== "ready" ? "Here's what's happening in your university community today."
    : dueThisWeek || overdue ? `You have ${plural(dueThisWeek, "deadline")} in the next 7 days${overdue ? `, and ${overdue} overdue` : ""}.`
    : "Nothing is due in the next 7 days. A good time to get ahead.";
  const emptyText = ready => status === "loading" ? "Loading..." : status === "error" ? "Couldn't load this. Please refresh the page." : ready;

  const stats = [
    { label: `${view.pending.length === 1 ? "assignment" : "assignments"} to finish`, value: view.pending.length, to: "/assignments" },
    { label: `study ${view.groups.length === 1 ? "group" : "groups"} joined`, value: view.groups.length, to: "/groups" },
    { label: `${view.going.length === 1 ? "event" : "events"} you're going to`, value: view.going.length, to: "/events" },
    { label: `${view.upcoming.length === 1 ? "event" : "events"} coming up`, value: view.upcoming.length, to: "/events" },
  ];
  const next = view.live ? { label: "Your group is live", title: view.live.name, text: "Members are in the meeting room now.", action: "Go to group" }
    : view.next ? { label: "Next group session", title: view.next.group, text: `${view.next.title}, ${format(new Date(view.next.startsAt), { weekday: "long", day: "numeric", month: "short" })} at ${time(view.next.startsAt)}`, action: "Go to group" }
    : { label: "Study groups", title: "Study smarter with UniHub", text: "Find people taking the same subject and plan a session together.", action: "Find a group" };

  return <>
    <header className="home-hero grainy">
      <h1>{greeting}, <strong>{user?.name?.split(" ")[0] || "there"}</strong></h1>
      <p className="home-lead">{lead}</p>
      <Link className="btn" to="/assignments">{view.pending.length ? "See what's due" : "Add an assignment"}</Link>
    </header>

    <div className="home-body">
      <section className="home-week" aria-labelledby="week-title">
        <header><h2 id="week-title">Your next 7 days</h2>
          <p className="week-key"><span className="is-deadline"><i/>Deadline</span><span className="is-session"><i/>Group</span><span className="is-event"><i/>Event</span></p>
        </header>
        <ol className="week-days">
          {view.week.map(({ day, items }, index) => <li className={`week-day${index === 0 ? " is-today" : ""}${items.length ? "" : " is-empty"}`} key={+day}>
            <p><b>{day.getDate()}</b>{index === 0 ? "Today" : format(day, { weekday: "short" })}</p>
            {items.map(item => <Link className={`week-item is-${item.kind}`} to={item.to} key={`${item.kind}-${item.key}`}><small><i/>{item.when}</small>{item.title}</Link>)}
          </li>)}
        </ol>
      </section>

      {/* Only the three most urgent. The full list is one click away. */}
      <section aria-labelledby="first-title">
        <header><h2 id="first-title">Finish first</h2><Link className="text-link" to="/assignments">All assignments</Link></header>
        {view.pending.length === 0 ? <p className="home-empty">{emptyText("No outstanding assignments. You're all caught up.")}</p> : view.pending.slice(0, 3).map(item => {
          const day = dueDay(item.dueDate), due = dueLabel(daysFromToday(day));
          return <div className="home-row" key={item._id}>
            <time dateTime={item.dueDate.slice(0, 10)}><b>{day.getDate()}</b>{format(day, { month: "short" })}</time>
            <div><strong>{item.title}</strong><small>{item.module || "Assignment"}</small></div>
            <span className={due.className}>{due.text}</span>
          </div>;
        })}
      </section>

      <div className="home-side">
        <section className="home-next" aria-labelledby="group-title">
          <header><h2 id="group-title">{next.label}</h2></header>
          <h3>{next.title}</h3><p>{next.text}</p>
          <Link className="btn btn-ghost" to="/groups">{next.action}</Link>
        </section>
        <section aria-labelledby="campus-title">
          <header><h2 id="campus-title">On campus</h2><Link className="text-link" to="/events">All events</Link></header>
          {view.upcoming.length === 0 ? <p className="home-empty">{emptyText("No upcoming events have been added yet.")}</p> : view.upcoming.slice(0, 2).map(event => <div className="home-row" key={event._id}>
            <time dateTime={event.date}><b>{new Date(event.date).getDate()}</b>{format(new Date(event.date), { month: "short" })}</time>
            <div><strong>{event.title}</strong><small>{time(event.date)}, {event.location || "location to be announced"}</small></div>
          </div>)}
        </section>
      </div>

      <nav className="home-totals" aria-label="Your totals">
        {stats.map(({ label, value, to }) => <Link to={to} key={label}><b>{status === "ready" ? value : "-"}</b>{label}</Link>)}
      </nav>
    </div>
  </>;
}
