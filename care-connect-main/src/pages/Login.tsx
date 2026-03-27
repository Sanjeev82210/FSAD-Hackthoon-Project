import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { loginUser, registerUser } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const { loginState } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [roleName, setRoleName] = useState('patient');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
            try {
      if (isLogin) {
        const data = await loginUser({ email, password });
        loginState(data.user, data.token);
        toast.success('Logged in successfully');
        // Let the state update flush and App component re-render correctly
        setTimeout(() => {
          window.location.href = '/';
        }, 100);
      } else {
        await registerUser({ name, email, password, roleName });
        toast.success('Registered successfully! You can now log in.');
        setIsLogin(true);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Authentication failed');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary/30 p-4">
      <div className="w-full max-w-md space-y-8 rounded-xl bg-card p-8 shadow-card border border-border">
        <div className="text-center">
          <h2 className="text-2xl font-bold font-display">{isLogin ? 'Welcome Back' : 'Create an Account'}</h2>
          <p className="text-muted-foreground mt-2 text-sm">
            {isLogin ? 'Enter your credentials to access your account' : 'Sign up to book appointments or manage schedule'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isLogin && (
            <>
              <div>
                <label className="text-sm font-medium">Full Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required placeholder="John Doe" className="mt-1" />
              </div>
              <div>
                <label className="text-sm font-medium">I am a...</label>
                <select 
                  value={roleName} 
                  onChange={(e) => setRoleName(e.target.value)}
                  className="w-full mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="patient">Patient</option>
                  <option value="doctor">Doctor</option>
                </select>
              </div>
            </>
          )}
          
          <div>
            <label className="text-sm font-medium">Email</label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" className="mt-1" />
          </div>
          
          <div>
            <label className="text-sm font-medium">Password</label>
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" className="mt-1" />
          </div>

          <Button type="submit" className="w-full">
            {isLogin ? 'Sign In' : 'Sign Up'}
          </Button>
        </form>

        <div className="text-center text-sm">
          <span className="text-muted-foreground">
            {isLogin ? "Don't have an account? " : "Already have an account? "}
          </span>
          <button 
            type="button" 
            onClick={() => setIsLogin(!isLogin)}
            className="font-medium text-primary hover:underline"
          >
            {isLogin ? 'Sign up' : 'Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}


