import { useEffect, useState } from "react";
import { Building, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";

interface CompanyWithUser {
  id: string;
  name: string;
  address: string;
  phone: string;
  gstNo: string;
  panNo: string;
  stateCode: string;
  userId: string;
  username: string | null;
  userEmail: string | null;
}

export default function Companies() {
  const [companies, setCompanies] = useState<CompanyWithUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadCompanies = async () => {
      setLoading(true);

      const { data, error } = await supabase
        .from("company_info")
        .select(`
        id,
        name,
        address,
        phone,
        gst_no,
        pan_no,
        state_code,
        user_id,
        user_profiles!company_info_user_profiles_fkey_2(username)
      `).order("name");

      if (error) {
        console.error("Error fetching companies:", error);
        setLoading(false);
        return;
      }

      // Also fetch user emails from auth (admins can see this)
      const userIds = data?.map((c: any) => c.user_id) || [];
      const { data: authUsers } = await supabase.auth.admin.listUsers();

      const emailMap = new Map<string, string>();
      if (authUsers?.users) {
        authUsers.users.forEach((u) => {
          emailMap.set(u.id, u.email || "");
        });
      }

      const transformed: CompanyWithUser[] = (data || []).map((row: any) => ({
        id: row.id,
        name: row.name,
        address: row.address,
        phone: row.phone,
        gstNo: row.gst_no,
        panNo: row.pan_no,
        stateCode: row.state_code,
        userId: row.user_id,
        username: row.user_profiles?.username || null,
        userEmail: emailMap.get(row.user_id) || null,
      }));

      setCompanies(transformed);
      setLoading(false);
    };

    loadCompanies();
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-3xl font-bold text-foreground">Companies</h1>
        <p className="text-muted-foreground mt-1">View all registered companies and their owners</p>
      </div>

      {loading ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <p className="text-muted-foreground">Loading companies...</p>
          </CardContent>
        </Card>
      ) : companies.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <Building className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <p className="text-muted-foreground">No companies registered yet</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {companies.map((company) => (
            <Card key={company.id} className="border-0 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Building className="h-5 w-5 text-primary" />
                  {company.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Users className="h-4 w-4" />
                  <span>Owner: </span>
                  <Badge variant="secondary">
                    {company.username || company.userEmail || "Unknown"}
                  </Badge>
                </div>
                <div>
                  <span className="text-muted-foreground">Address:</span> {company.address}
                </div>
                <div>
                  <span className="text-muted-foreground">Phone:</span> {company.phone}
                </div>
                <div className="flex gap-4">
                  <div>
                    <span className="text-muted-foreground">GST:</span> {company.gstNo}
                  </div>
                  <div>
                    <span className="text-muted-foreground">PAN:</span> {company.panNo}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">State Code:</span> {company.stateCode}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
