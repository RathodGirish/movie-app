import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { getCompanyInfo, saveCompanyInfo, updateUsername } from "@/lib/storage";
import { toast } from "@/hooks/use-toast";
import type { CompanyInfo } from "@/types";

const emptyCompany: CompanyInfo = {
  name: "",
  phone: "",
  address: "",
  gstNo: "",
  panNo: "",
  stateCode: "",
};

export default function Profile() {
  const navigate = useNavigate();
  const { profile, hasCompanyInfo } = useAuth();

  // Redirect admins away - they don't use this page
  useEffect(() => {
    if (profile?.role === "admin" || profile?.role === "super_admin") {
      navigate("/admin/companies");
    }
  }, [profile?.role, navigate]);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>("");

  const [company, setCompany] = useState<CompanyInfo>(emptyCompany);
  const [username, setUsername] = useState<string>(profile?.username || "");

  const isUser = useMemo(() => profile?.role === "user", [profile?.role]);

  useEffect(() => {
    setUsername(profile?.username || "");
  }, [profile?.username]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await getCompanyInfo({ forceRefresh: true });
        if (!active) return;
        // Only set if data exists, otherwise keep empty for new users
        if (data) {
          setCompany(data);
        }
      } catch (e: any) {
        if (!active) return;
        setError(e?.message || "Failed to load company info");
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    if (!company.name.trim()) return "Company name is required";
    if (!company.phone.trim()) return "Phone number is required";
    if (!company.address.trim()) return "Address is required";
    if (!company.gstNo.trim()) return "GST number is required";
    if (!company.panNo.trim()) return "PAN number is required";
    if (!company.stateCode.trim()) return "State code is required";
    return "";
  };

  const onSave = async () => {
    setError("");
    const msg = validate();
    if (msg) {
      setError(msg);
      return;
    }
    setSaving(true);
    try {
      // Update username if changed
      if (username !== profile?.username) {
        await updateUsername(username);
      }
      await saveCompanyInfo(company);
      
      toast({
        title: "Saved",
        description: "Your profile has been updated successfully.",
      });
      
      // Only redirect if this is first-time setup
      if (!hasCompanyInfo) {
        window.location.href = "/";
      } else {
        setSaving(false);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to save");
      setSaving(false);
    }
  };

  const content = (
    <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-xl sm:text-2xl">Profile / Company Setup</CardTitle>
          <CardDescription className="text-sm sm:text-base">
            {isUser && !hasCompanyInfo
              ? "Company details are required before you can create bills."
              : "Update your company information."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {error && (
            <Alert variant="destructive" className="text-sm">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <div className="text-sm text-muted-foreground text-center py-8">Loading...</div>
          ) : (
            <>
              {/* Username field */}
              <div className="space-y-2 pb-4 border-b">
                <Label className="text-sm sm:text-base">Username</Label>
                <Input
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="text-sm sm:text-base"
                />
                <p className="text-xs text-muted-foreground">You can use this username to login instead of email</p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:gap-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                  <div className="space-y-2">
                    <Label className="text-sm sm:text-base">Company Name *</Label>
                    <Input
                      placeholder="Your Company Name"
                      value={company.name}
                      onChange={(e) => setCompany({ ...company, name: e.target.value })}
                      className="text-sm sm:text-base"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm sm:text-base">Phone Number *</Label>
                    <Input
                      placeholder="Phone number"
                      value={company.phone}
                      onChange={(e) => setCompany({ ...company, phone: e.target.value })}
                      className="text-sm sm:text-base"
                      required
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label className="text-sm sm:text-base">Address *</Label>
                  <Input
                    placeholder="Full address"
                    value={company.address}
                    onChange={(e) => setCompany({ ...company, address: e.target.value })}
                    className="text-sm sm:text-base"
                    required
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                  <div className="space-y-2">
                    <Label className="text-sm sm:text-base">GST Number *</Label>
                    <Input
                      placeholder="GST Number"
                      value={company.gstNo}
                      onChange={(e) => setCompany({ ...company, gstNo: e.target.value })}
                      className="text-sm sm:text-base"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm sm:text-base">PAN Number *</Label>
                    <Input
                      placeholder="PAN Number"
                      value={company.panNo}
                      onChange={(e) => setCompany({ ...company, panNo: e.target.value })}
                      className="text-sm sm:text-base"
                      required
                    />
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                  <div className="space-y-2">
                    <Label className="text-sm sm:text-base">State Code *</Label>
                    <Input
                      placeholder="e.g. 24 (GUJARAT)"
                      value={company.stateCode}
                      onChange={(e) => setCompany({ ...company, stateCode: e.target.value })}
                      className="text-sm sm:text-base"
                      required
                    />
                  </div>
                  {/* Spacer for alignment on desktop */}
                  <div className="hidden md:block" />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t">
                <Button 
                  onClick={onSave} 
                  disabled={saving} 
                  className="min-w-28 w-full sm:w-auto"
                  size="lg"
                >
                  {saving ? "Saving..." : "Save"}
                </Button>
                {hasCompanyInfo && (
                  <Button 
                    variant="outline" 
                    onClick={() => navigate("/")}
                    className="w-full sm:w-auto"
                    size="lg"
                  >
                    Back
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // Show with sidebar if user already has company info (editing)
  // Show without sidebar if first-time setup
  if (hasCompanyInfo) {
    return <AppLayout>{content}</AppLayout>;
  }

  return content;
}