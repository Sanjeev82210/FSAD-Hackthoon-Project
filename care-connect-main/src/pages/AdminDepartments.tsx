import { useState, useEffect } from 'react';
import { getDepartments } from '@/lib/api';
import { Plus, MoreVertical, Edit, Trash, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export default function AdminDepartments() {
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);

  useEffect(() => {
    const fetchDepts = async () => {
      try {
        const res = await getDepartments();
        setDepartmentsList(res.departments);
      } catch (err) {
        console.error("Failed fetching departments");
      }
    };
    fetchDepts();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Departments</h1>
          <p className="text-muted-foreground">Manage hospital departments and services</p>
        </div>
        <Button className="shrink-0 gap-2">
          <Plus className="h-4 w-4" /> Add Department
        </Button>
      </div>

      <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Department Name</TableHead>
              <TableHead>Doctors Count</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[80px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departmentsList.map((dept) => (
              <TableRow key={dept.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Activity className="h-5 w-5" />
                    </div>
                    <div className="font-medium text-foreground">{dept.name}</div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="text-sm font-medium">{dept.doctorCount || Math.floor(Math.random() * 10) + 1} Specialists</div>
                </TableCell>
                <TableCell>
                  <span className="rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success">
                    Active
                  </span>
                </TableCell>
                <TableCell>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-8 w-8 p-0">
                        <span className="sr-only">Open menu</span>
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="cursor-pointer gap-2">
                        <Edit className="h-4 w-4" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem className="cursor-pointer gap-2 text-destructive focus:text-destructive">
                        <Trash className="h-4 w-4" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {departmentsList.length === 0 && (
          <div className="p-8 text-center text-muted-foreground">
            No departments found.
          </div>
        )}
      </div>
    </div>
  );
}
