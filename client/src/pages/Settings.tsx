import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertSmtpSettingsSchema } from "@shared/schema";
import { z } from "zod";

type SmtpSettingsForm = z.infer<typeof insertSmtpSettingsSchema>;

export default function Settings() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { toast } = useToast();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Only allow admin users
  useEffect(() => {
    if (user && user.role !== "admin") {
      toast({
        title: "Access Denied",
        description: "Only administrators can access settings.",
        variant: "destructive",
      });
    }
  }, [user, toast]);

  const { data: smtpSettings, isLoading: settingsLoading } = useQuery({
    queryKey: ["/api/smtp-settings"],
    retry: false,
    enabled: !!user && user.role === "admin",
  });

  const form = useForm<SmtpSettingsForm>({
    resolver: zodResolver(insertSmtpSettingsSchema),
    defaultValues: {
      smtpHost: "",
      smtpPort: 587,
      smtpUser: "",
      smtpPassword: "",
      fromEmail: "",
      fromName: "",
      isEnabled: false,
    },
  });

  // Update form when settings are loaded
  useEffect(() => {
    if (smtpSettings) {
      form.reset({
        smtpHost: smtpSettings.smtpHost || "",
        smtpPort: smtpSettings.smtpPort || 587,
        smtpUser: smtpSettings.smtpUser || "",
        smtpPassword: smtpSettings.smtpPassword || "",
        fromEmail: smtpSettings.fromEmail || "",
        fromName: smtpSettings.fromName || "",
        isEnabled: smtpSettings.isEnabled || false,
      });
    }
  }, [smtpSettings, form]);

  const saveSmtpMutation = useMutation({
    mutationFn: async (data: SmtpSettingsForm) => {
      const method = smtpSettings ? "PUT" : "POST";
      return await apiRequest(method, "/api/smtp-settings", data);
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "SMTP settings saved successfully",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/smtp-settings"] });
    },
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to save SMTP settings",
        variant: "destructive",
      });
    },
  });

  const testEmailMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/smtp-settings/test", {});
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Test email sent successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "Failed to send test email. Please check your SMTP settings.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SmtpSettingsForm) => {
    saveSmtpMutation.mutate(data);
  };

  const handleTestEmail = () => {
    testEmailMutation.mutate();
  };

  if (!user) return null;

  if (user.role !== "admin") {
    return (
      <div className="p-6">
        <div className="max-w-4xl mx-auto">
          <Card>
            <CardContent className="p-6 text-center">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Access Denied</h3>
              <p className="text-gray-600">Only administrators can access system settings.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>SMTP Email Configuration</CardTitle>
            <p className="text-sm text-gray-600">Configure SMTP settings for automatic email notifications when urgent tickets are created.</p>
          </CardHeader>
          
          <CardContent className="p-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6" data-testid="form-smtp-settings">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="smtpHost"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Host</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="smtp.gmail.com"
                            {...field}
                            data-testid="input-smtp-host"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="smtpPort"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Port</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            placeholder="587"
                            {...field}
                            onChange={(e) => field.onChange(parseInt(e.target.value))}
                            data-testid="input-smtp-port"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="smtpUser"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Username</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="your-email@domain.com"
                            {...field}
                            data-testid="input-smtp-user"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="smtpPassword"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>SMTP Password</FormLabel>
                        <FormControl>
                          <Input
                            type="password"
                            placeholder="••••••••"
                            {...field}
                            data-testid="input-smtp-password"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="fromEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>From Email</FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="noreply@company.com"
                            {...field}
                            data-testid="input-from-email"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="fromName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>From Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="IT Support Team"
                            {...field}
                            data-testid="input-from-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                
                <FormField
                  control={form.control}
                  name="isEnabled"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Enable Email Notifications</FormLabel>
                        <p className="text-sm text-gray-500">
                          Send automatic emails to IT team when urgent tickets are created
                        </p>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-email-enabled"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                
                <div className="flex justify-between pt-4 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleTestEmail}
                    disabled={testEmailMutation.isPending || !form.watch("isEnabled")}
                    data-testid="button-test-email"
                  >
                    {testEmailMutation.isPending ? "Sending..." : "Send Test Email"}
                  </Button>
                  
                  <Button
                    type="submit"
                    disabled={saveSmtpMutation.isPending}
                    className="bg-blue-600 hover:bg-blue-700"
                    data-testid="button-save-settings"
                  >
                    {saveSmtpMutation.isPending ? "Saving..." : "Save Settings"}
                  </Button>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}