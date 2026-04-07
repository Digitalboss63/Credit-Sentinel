import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Save, User, Building2, MapPin, Phone, Mail, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

const API_BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") + "/api";

async function fetchProfile() {
  const res = await fetch(`${API_BASE}/settings/profile`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to load profile");
  return res.json();
}

async function saveProfile(data: Record<string, string>) {
  const res = await fetch(`${API_BASE}/settings/profile`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Failed to save profile");
  return res.json();
}

const EMPTY = {
  senderName: "",
  firmName: "",
  barNumber: "",
  address: "",
  city: "",
  state: "",
  zip: "",
  phone: "",
  email: "",
};

export default function SettingsPage() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [form, setForm] = useState(EMPTY);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["agent-profile"],
    queryFn: fetchProfile,
  });

  useEffect(() => {
    if (profile) setForm({ ...EMPTY, ...profile });
  }, [profile]);

  const mutation = useMutation({
    mutationFn: saveProfile,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agent-profile"] });
      toast({ title: "Profile saved", description: "Your information will now appear on all generated documents." });
    },
    onError: () => {
      toast({ title: "Save failed", description: "Please try again.", variant: "destructive" });
    },
  });

  const set = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(form);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1F3864]">Agent Profile</h1>
        <p className="text-muted-foreground mt-1">
          This information is auto-populated into every document you generate. Fill it in once and never touch a placeholder again.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4 text-[#C00000]" />
              Identity &amp; Credentials
            </CardTitle>
            <CardDescription>
              Your full legal name is required. Firm name and bar/license number are optional — leave blank if you are a paralegal, credit recovery agent, or acting in an individual capacity.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="senderName">Full Legal Name <span className="text-[#C00000]">*</span></Label>
              <Input
                id="senderName"
                value={form.senderName}
                onChange={set("senderName")}
                placeholder="e.g. Lamont Houser Junior"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firmName" className="flex items-center gap-1">
                  <Building2 className="h-3 w-3" /> Firm / Company Name
                  <span className="text-xs text-muted-foreground ml-1">(optional)</span>
                </Label>
                <Input
                  id="firmName"
                  value={form.firmName}
                  onChange={set("firmName")}
                  placeholder="e.g. Claytara Legal Group LLC"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="barNumber" className="flex items-center gap-1">
                  <Hash className="h-3 w-3" /> Bar / License Number
                  <span className="text-xs text-muted-foreground ml-1">(optional)</span>
                </Label>
                <Input
                  id="barNumber"
                  value={form.barNumber}
                  onChange={set("barNumber")}
                  placeholder="e.g. GA-123456 (attorneys only)"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-[#C00000]" />
              Mailing Address
            </CardTitle>
            <CardDescription>Physical address used on all outgoing correspondence.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="address">Street Address <span className="text-[#C00000]">*</span></Label>
              <Input
                id="address"
                value={form.address}
                onChange={set("address")}
                placeholder="e.g. 100 Peachtree St NW, Suite 800"
                required
              />
            </div>
            <div className="grid grid-cols-5 gap-3">
              <div className="col-span-2 space-y-2">
                <Label htmlFor="city">City <span className="text-[#C00000]">*</span></Label>
                <Input
                  id="city"
                  value={form.city}
                  onChange={set("city")}
                  placeholder="Atlanta"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State <span className="text-[#C00000]">*</span></Label>
                <Input
                  id="state"
                  value={form.state}
                  onChange={set("state")}
                  placeholder="GA"
                  maxLength={2}
                  className="uppercase"
                  required
                />
              </div>
              <div className="col-span-2 space-y-2">
                <Label htmlFor="zip">ZIP Code <span className="text-[#C00000]">*</span></Label>
                <Input
                  id="zip"
                  value={form.zip}
                  onChange={set("zip")}
                  placeholder="30303"
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Phone className="h-4 w-4 text-[#C00000]" />
              Contact Information
            </CardTitle>
            <CardDescription>Phone and email shown in document headers and signature blocks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone" className="flex items-center gap-1">
                  <Phone className="h-3 w-3" /> Phone <span className="text-[#C00000]">*</span>
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={set("phone")}
                  placeholder="(404) 555-0100"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email" className="flex items-center gap-1">
                  <Mail className="h-3 w-3" /> Email <span className="text-[#C00000]">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={set("email")}
                  placeholder="agent@lawfirm.com"
                  required
                />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={mutation.isPending}
            className="bg-[#1F3864] hover:bg-[#162d52] text-white px-8"
          >
            <Save className="h-4 w-4 mr-2" />
            {mutation.isPending ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      </form>

      <p className="text-xs text-muted-foreground text-center pb-4">
        Without Prejudice — UCC 1-308 &nbsp;|&nbsp; Profile data is stored securely and used only for document generation.
      </p>
    </div>
  );
}
