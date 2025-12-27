import { useMemo, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createUserAsSuperAdmin } from "@/lib/adminUsers";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle, Copy, Mail, UserPlus } from "lucide-react";

interface CreatedUser {
  email: string;
  password: string;
  username?: string;
  role: string;
}

export default function UserManagement() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [autoConfirm, setAutoConfirm] = useState(true);
  const [role, setRole] = useState<"admin" | "user">("user");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdUser, setCreatedUser] = useState<CreatedUser | null>(null);

  const canSubmit = useMemo(() => {
    return !!email.trim() && !!password && !submitting;
  }, [email, password, submitting]);

  const onCreate = async () => {
    setError("");
    setCreatedUser(null);
    setSubmitting(true);
    try {
      const result = await createUserAsSuperAdmin({
        email: email.trim().toLowerCase(),
        password,
        username: username.trim() ? username.trim() : undefined,
        autoConfirm,
        role,
      });
      // Store created user info for display
      setCreatedUser({
        email: result.email,
        password: password, // Keep the password for display
        username: username.trim() || undefined,
        role,
      });
      toast({
        title: "User created successfully",
        description: result.email,
      });
      // Reset form
      setEmail("");
      setPassword("");
      setUsername("");
      setAutoConfirm(true);
      setRole("user");
    } catch (e: any) {
      setError(e?.message || "Failed to create user");
    } finally {
      setSubmitting(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard` });
  };

  const copyCredentials = () => {
    if (!createdUser) return;
    const text = `Email: ${createdUser.email}\nPassword: ${createdUser.password}${createdUser.username ? `\nUsername: ${createdUser.username}` : ""}\nRole: ${createdUser.role}`;
    navigator.clipboard.writeText(text);
    toast({ title: "Credentials copied to clipboard" });
  };

  const sendCredentialsEmail = () => {
    if (!createdUser) return;
    const subject = encodeURIComponent("Your Account Credentials");
    const body = encodeURIComponent(
      `Hello,\n\nYour account has been created.\n\nEmail: ${createdUser.email}\nPassword: ${createdUser.password}${createdUser.username ? `\nUsername: ${createdUser.username}` : ""}\nRole: ${createdUser.role}\n\nPlease change your password after first login.\n\nRegards`
    );
    window.open(`mailto:${createdUser.email}?subject=${subject}&body=${body}`, "_blank");
  };

  const resetResult = () => {
    setCreatedUser(null);
    setError("");
  };

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        {/* Create User Form */}
        <Card className="border-0 shadow-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              User Management
            </CardTitle>
            <CardDescription>
              Create new users (Admin/User). Only Super Admin can access this page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  placeholder="user@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="off"
                />
              </div>

              <div className="space-y-2">
                <Label>Password</Label>
                <Input
                  type="password"
                  placeholder="Set initial password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <div className="space-y-2">
                <Label>Username (optional)</Label>
                <Input
                  type="text"
                  placeholder="Optional username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  User can update this later from their profile page.
                </p>
              </div>

              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={role} onValueChange={(v) => setRole(v as "admin" | "user")}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-border p-4 md:col-span-2">
                <div>
                  <p className="font-medium text-sm">Auto Confirm User</p>
                  <p className="text-xs text-muted-foreground">
                    If enabled, the user can log in immediately (no email verification required).
                  </p>
                </div>
                <Switch checked={autoConfirm} onCheckedChange={setAutoConfirm} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Button onClick={onCreate} disabled={!canSubmit} className="min-w-32">
                {submitting ? "Creating..." : "Create User"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Error Result */}
        {error && (
          <Card className="border-red-200 bg-red-50 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <XCircle className="h-6 w-6 text-red-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-red-800">User Creation Failed</h3>
                  <p className="text-red-700 mt-1">{error}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3 border-red-300 text-red-700 hover:bg-red-100"
                    onClick={resetResult}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Success Result */}
        {createdUser && (
          <Card className="border-green-200 bg-green-50 shadow-md">
            <CardContent className="pt-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="h-6 w-6 text-green-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-green-800">User Created Successfully</h3>
                  
                  <div className="mt-4 space-y-3 bg-white rounded-lg p-4 border border-green-200">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">Email</p>
                        <p className="font-mono text-sm">{createdUser.email}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => copyToClipboard(createdUser.email, "Email")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-muted-foreground">Password</p>
                        <p className="font-mono text-sm">{createdUser.password}</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => copyToClipboard(createdUser.password, "Password")}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>

                    {createdUser.username && (
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-muted-foreground">Username</p>
                          <p className="font-mono text-sm">{createdUser.username}</p>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => copyToClipboard(createdUser.username!, "Username")}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    )}

                    <div>
                      <p className="text-xs text-muted-foreground">Role</p>
                      <p className="font-mono text-sm capitalize">{createdUser.role}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-green-300 text-green-700 hover:bg-green-100"
                      onClick={copyCredentials}
                    >
                      <Copy className="h-4 w-4 mr-2" />
                      Copy All Credentials
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-green-300 text-green-700 hover:bg-green-100"
                      onClick={sendCredentialsEmail}
                    >
                      <Mail className="h-4 w-4 mr-2" />
                      Send via Email
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetResult}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
