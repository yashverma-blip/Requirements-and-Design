// import React from 'react';
// import { NavLink } from 'react-router-dom';
// import { UploadCloud, BarChart2, ListChecks, PenTool } from 'lucide-react';

// const Navbar = () => {
//   const navItems = [
//     { name: 'Upload Documents', path: '/', icon: UploadCloud },
//     { name: 'Analysis Summary', path: '/analysis', icon: BarChart2 },
//     { name: 'Requirements', path: '/requirements', icon: ListChecks },
//     { name: 'Design Studio', path: '/design', icon: PenTool },
//   ];

//   return (
//     <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-50">
//       <div className="container mx-auto px-4">
//         <div className="flex items-center justify-between h-16">
          
//           {/* Logo Area */}
//           <div className="flex items-center space-x-3">
//             <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-blue-500/50 shadow-lg">
//               J
//             </div>
//             <span className="text-xl font-bold tracking-tight">Jade Orion</span>
//           </div>

//           {/* Navigation Tabs */}
//           <nav className="flex space-x-1">
//             {navItems.map((item) => (
//               <NavLink
//                 key={item.name}
//                 to={item.path}
//                 className={({ isActive }) =>
//                   `flex items-center px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
//                     isActive
//                       ? 'bg-blue-600 text-white shadow-md'
//                       : 'text-slate-300 hover:bg-slate-800 hover:text-white'
//                   }`
//                 }
//               >
//                 <item.icon className="w-4 h-4 mr-2" />
//                 {item.name}
//               </NavLink>
//             ))}
//           </nav>

//           {/* User Profile (Visual only) */}
//           <div className="flex items-center space-x-3">
//             <div className="text-right hidden md:block">
//               <p className="text-sm font-medium text-white">Architect</p>
//               <p className="text-xs text-slate-400">Enterprise Admin</p>
//             </div>
//             <div className="h-9 w-9 rounded-full bg-slate-700 border border-slate-600 flex items-center justify-center">
//               A
//             </div>
//           </div>
//         </div>
//       </div>
//     </header>
//   );
// };

// export default Navbar;


import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { UploadCloud, BarChart2, ListChecks, PenTool, LogOut, LayoutDashboard } from 'lucide-react';
import { logout } from '../redux/projectSlice';

const Navbar = () => {
  const { user, projectName } = useSelector((state) => state.project);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/');
  };

 const navItems = [
    { name: 'My Projects', path: '/my-projects', icon: LayoutDashboard },
    { name: 'Upload', path: '/upload', icon: UploadCloud }, // <-- Naam change kar diya
    { name: 'Analysis', path: '/analysis', icon: BarChart2 },
    { name: 'Requirements', path: '/requirements', icon: ListChecks },
    { name: 'Design Studio', path: '/design', icon: PenTool },
  ];
  // Agar user logged in nahi hai, toh Navbar mat dikhao (Auth page pe clean UI chahiye)
  if (!user) return null;

  return (
    <header className="bg-slate-900 text-white shadow-lg sticky top-0 z-50">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-blue-500/50">J</div>
            <span className="text-xl font-bold tracking-tight mr-6">Jade Orion</span>
            
            {/* CURRENT PROJECT NAME BADGE */}
            {projectName && (
                <span className="hidden lg:flex items-center bg-slate-800 text-blue-400 px-3 py-1 rounded-full text-xs font-medium border border-slate-700">
                    <span className="w-2 h-2 rounded-full bg-blue-500 mr-2 animate-pulse"></span>
                    {projectName}
                </span>
            )}
          </div>

          <nav className="flex space-x-1">
            {navItems.map((item) => (
              <NavLink key={item.name} to={item.path}
                className={({ isActive }) =>
                  `flex items-center px-4 py-2 rounded-md text-sm font-medium transition-all duration-200 ${
                    isActive ? 'bg-blue-600 text-white shadow-md' : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }>
                <item.icon className="w-4 h-4 mr-2" /> {item.name}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center space-x-4">
            <div className="text-right hidden md:block">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <p className="text-xs text-slate-400">Architect</p>
            </div>
            <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors" title="Logout">
                <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Navbar;