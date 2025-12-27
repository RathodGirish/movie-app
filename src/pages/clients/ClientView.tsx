import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Edit } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Client } from "@/types";
import { getClient } from "@/lib/storage";

export default function ClientView() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [client, setClient] = useState<Client | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      const found = await getClient(id);
      setClient(found);
    };
    load();
  }, [id]);

  if (!client) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate("/clients")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-display text-3xl font-bold text-foreground">Client not found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/clients")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="font-display text-3xl font-bold text-foreground">Client</h1>
            <p className="text-muted-foreground mt-1">{client.name}</p>
          </div>
        </div>
        <Link to={`/clients/${client.id}/edit`}>
          <Button variant="outline" className="gap-2">
            <Edit className="h-4 w-4" />
            Edit
          </Button>
        </Link>
      </div>

      <Card className="border-0 shadow-sm">
        <CardHeader>
          <CardTitle>Client Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Company Name</span>
            <span className="font-medium text-right">{client.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Address</span>
            <span className="font-medium text-right">{client.address}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">GST No.</span>
            <span className="font-mono">{client.gstNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">PAN No.</span>
            <span className="font-mono">{client.panNo}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">State Code</span>
            <span className="font-medium">{client.stateCode}</span>
          </div>
          {client.phone && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Phone</span>
              <span className="font-medium">{client.phone}</span>
            </div>
          )}
          {client.email && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Email</span>
              <span className="font-medium">{client.email}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

