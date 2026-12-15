import { useState, useEffect } from "react";
import { db } from "../services/firebase";
import { collection, getDocs, doc, updateDoc } from "firebase/firestore";
import { ShieldAlert, Users, Settings, Activity } from "lucide-react";
import { useToast } from "../context/ToastContext";

export default function AdminPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  useEffect(() => {
    async function fetchUsers() {
      try {
        const querySnapshot = await getDocs(collection(db, "users"));
        const usersList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setUsers(usersList);
      } catch (err) {
        console.error("Failed to fetch users:", err);
        addToast("Error fetching users. Ensure you have admin permissions.", "error");
      } finally {
        setLoading(false);
      }
    }
    fetchUsers();
  }, [addToast]);

  const handleRoleChange = async (uid, newRole) => {
    try {
      await updateDoc(doc(db, "users", uid), { role: newRole });
      setUsers(users.map(u => u.id === uid ? { ...u, role: newRole } : u));
      addToast("User role updated successfully.", "success");
    } catch (err) {
      console.error("Failed to update role:", err);
      addToast("Failed to update role.", "error");
    }
  };

  const handleStatusChange = async (uid, currentStatus) => {
    const newStatus = currentStatus === "active" ? "disabled" : "active";
    try {
      await updateDoc(doc(db, "users", uid), { status: newStatus });
      setUsers(users.map(u => u.id === uid ? { ...u, status: newStatus } : u));
      addToast(`User account ${newStatus}.`, "success");
    } catch (err) {
      addToast("Failed to update account status.", "error");
    }
  };

  if (loading) return <div className="p-8 text-center text-xs text-gray-400">Loading admin dashboard...</div>;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-3 bg-rose-500/10 text-rose-500 rounded-xl">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">System Administration</h2>
          <p className="text-xs text-gray-500">Manage users, security configurations, and audit logs.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <Users className="w-5 h-5 text-blue-500" />
            <span className="text-xs font-bold text-gray-400 uppercase">Total Users</span>
          </div>
          <p className="text-3xl font-extrabold text-gray-900 dark:text-white">{users.length}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <ShieldAlert className="w-5 h-5 text-emerald-500" />
            <span className="text-xs font-bold text-gray-400 uppercase">Administrators</span>
          </div>
          <p className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
            {users.filter(u => u.role === 'admin').length}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <Activity className="w-5 h-5 text-amber-500" />
            <span className="text-xs font-bold text-gray-400 uppercase">System Status</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">Secure</p>
          <p className="text-[10px] text-gray-500">All security rules enforcing</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-slate-800 flex justify-between items-center">
          <h3 className="font-bold text-gray-900 dark:text-white text-sm">User Management</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-slate-800/50 text-gray-500 dark:text-slate-400 text-xs uppercase font-semibold">
              <tr>
                <th className="px-6 py-3">User</th>
                <th className="px-6 py-3">Providers</th>
                <th className="px-6 py-3">Verified</th>
                <th className="px-6 py-3">Role</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800 text-gray-700 dark:text-gray-300">
              {users.map(user => (
                <tr key={user.id} className="hover:bg-gray-50 dark:hover:bg-slate-800/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-gray-900 dark:text-white">{user.displayName}</div>
                    <div className="text-xs text-gray-500">{user.email || user.phoneNumber}</div>
                  </td>
                  <td className="px-6 py-4 text-xs font-mono">{user.providers?.join(", ")}</td>
                  <td className="px-6 py-4">
                    {user.emailVerified ? (
                      <span className="px-2 py-1 bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 rounded-md text-[10px] font-bold">Yes</span>
                    ) : (
                      <span className="px-2 py-1 bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 rounded-md text-[10px] font-bold">No</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <select
                      value={user.role}
                      onChange={(e) => handleRoleChange(user.id, e.target.value)}
                      className="bg-transparent border border-gray-300 dark:border-slate-700 rounded-lg text-xs py-1 px-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-slate-800"
                    >
                      <option value="user">User</option>
                      <option value="researcher">Researcher</option>
                      <option value="doctor">Doctor</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-6 py-4">
                     {user.status === 'active' ? (
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 rounded-md text-[10px] font-bold">Active</span>
                    ) : (
                      <span className="px-2 py-1 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 rounded-md text-[10px] font-bold">Disabled</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleStatusChange(user.id, user.status)}
                      className="text-xs font-semibold text-rose-500 hover:text-rose-600 transition-colors"
                    >
                      {user.status === 'active' ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
