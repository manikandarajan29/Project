import { Link, useLocation } from "wouter";
import { Activity, ShieldAlert, Cpu, Radar, Terminal, Zap, Signal } from "lucide-react";
import { useWebsocket } from "@/hooks/use-websocket";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { isConnected } = useWebsocket();

  const navItems = [
    { href: "/", label: "Fleet Dashboard", icon: Radar },
    { href: "/drones", label: "Drone Registry", icon: Cpu },
    { href: "/sessions", label: "Flight Sessions", icon: Activity },
    { href: "/alerts", label: "Security Alerts", icon: ShieldAlert },
    { href: "/commands", label: "Command Override", icon: Terminal },
    { href: "/simulation", label: "Attack Simulation", icon: Zap },
  ];

  return (
    <div className="flex h-screen w-full bg-background text-foreground overflow-hidden font-sans dark">
      {/* Sidebar */}
      <aside className="w-64 border-r border-border bg-sidebar flex flex-col z-20">
        <div className="h-16 flex items-center px-6 border-b border-border">
          <div className="flex items-center gap-2 text-primary">
            <Radar className="w-6 h-6 animate-pulse" />
            <span className="font-mono font-bold tracking-widest text-lg">AEROTRUST</span>
          </div>
        </div>
        
        <nav className="flex-1 py-6 px-3 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <div className={`flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer group
                  ${isActive 
                    ? "bg-primary/10 text-primary border border-primary/20" 
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground border border-transparent"
                  }
                `}>
                  <Icon className={`w-5 h-5 ${isActive ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`} />
                  <span className="font-mono text-sm uppercase tracking-wider">{item.label}</span>
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="flex items-center gap-3 px-2">
            <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-chart-4 shadow-[0_0_8px_var(--color-chart-4)]' : 'bg-destructive shadow-[0_0_8px_var(--color-destructive)]'}`} />
            <div className="flex flex-col">
              <span className="text-xs font-mono text-muted-foreground">SECURE LINK</span>
              <span className={`text-[10px] font-mono font-bold ${isConnected ? 'text-chart-4' : 'text-destructive'}`}>
                {isConnected ? 'CONNECTED' : 'DISCONNECTED'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Subtle grid background for the whole app to give it that tactical feel */}
        <div className="absolute inset-0 pointer-events-none opacity-5" 
             style={{ backgroundImage: 'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)', backgroundSize: '40px 40px' }}>
        </div>
        
        <div className="flex-1 overflow-auto relative z-10 p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
