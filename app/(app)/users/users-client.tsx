// app/admin/users/users-client.tsx
'use client'
import { Edit, Trash2, Shield, User as UserIcon, EyeIcon } from 'lucide-react'
import { useState } from 'react'

import { ProfileRow, AppRole } from '@/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { updateUserRole, deleteUser } from './users'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

interface UsersClientProps {
  initialUsers: ProfileRow[] | undefined
}

const ROLE_COLORS: Record<AppRole, 'default' | 'secondary' | 'destructive'> = {
  Admin: 'destructive',
  Moderator: 'default',
  User: 'secondary',
  Viewer: 'secondary',
}

const ROLE_ICONS: Record<AppRole, typeof Shield> = {
  Admin: Shield,
  Moderator: UserIcon,
  User: UserIcon,
  Viewer: EyeIcon,
}

export function UsersClient({ initialUsers }: UsersClientProps) {
  const [users, setUsers] = useState(initialUsers || [])
  const [editingUser, setEditingUser] = useState<ProfileRow | null>(null)
  const [deletingUser, setDeletingUser] = useState<ProfileRow | null>(null)
  const [selectedRole, setSelectedRole] = useState<AppRole>('User')

  const handleUpdateRole = async () => {
    if (!editingUser) return
    
    const result = await updateUserRole(editingUser.id, selectedRole)
    
    if (result.success) {
      toast('User role updated successfully')
      setUsers(users.map(u => u.id === editingUser.id ? result.data : u))
      setEditingUser(null)
    } else {
      toast.error(result.error)
    }
  }

  const handleDelete = async () => {
    if (!deletingUser) return
    
    const result = await deleteUser(deletingUser.id)
    
    if (result.success) {
      toast('User deleted successfully')
      setUsers(users.filter(u => u.id !== deletingUser.id))
      setDeletingUser(null)
    } else {
      toast.error(result.error)
    }
  }

  const openEditDialog = (user: ProfileRow) => {
    setEditingUser(user)
    setSelectedRole(user.role)
  }

  const roleStats = {
    Admin: users.filter(u => u.role === 'Admin').length,
    Moderator: users.filter(u => u.role === 'Moderator').length,
    User: users.filter(u => u.role === 'User').length,
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold">User Management</h1>
        <p className="text-muted-foreground">Manage user roles and permissions</p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3 mb-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <UserIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{users.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">HR Staff</CardTitle>
            <UserIcon className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.User}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Managers</CardTitle>
            <Shield className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{roleStats.Moderator}</div>
          </CardContent>
        </Card>
      </div>

      {/* Users Table */}
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Created At</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => {
                const RoleIcon = ROLE_ICONS[user.role]
                return (
                  <TableRow key={user.id}>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell>
                      <Badge variant={ROLE_COLORS[user.role]} className="gap-1">
                        <RoleIcon className="h-3 w-3" />
                        {user.role}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {new Date(user.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(user)}
                        >
                          <Edit className="h-4 w-4 mr-1" />
                          Edit Role
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setDeletingUser(user)}
                        >
                          <Trash2 className="h-4 w-4 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Edit Role Dialog */}
      <Dialog open={!!editingUser} onOpenChange={() => setEditingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update User Role</DialogTitle>
            <DialogDescription>
              Change the role for {editingUser?.email}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="role">Role</Label>
              <Select value={selectedRole} onValueChange={(value) => setSelectedRole(value as AppRole)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Moderator">Moderator - For Managers</SelectItem>
                  <SelectItem value="User">User - HR Staff</SelectItem>
                  <SelectItem value="Viewer">Viewer - Restricted Access</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="rounded-md bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Role Permissions:</p>
              {selectedRole === 'Moderator' && (
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>Manage all employees, payroll, reports</li>
                  <li>Cannot manage users</li>
                  <li>Managers, approve payroll</li>
                </ul>
              )}
              {selectedRole === 'User' && (
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>For HR Staff</li>
                  <li>Create and manage employees, attendances, and payroll</li>
                  <li>Can run payroll for Managers approval</li>
                </ul>
              )}
              {selectedRole === 'Viewer' && (
                <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                  <li>View all notes and folders</li>
                  <li>Cannot create or manage any</li>
                </ul>
              )}
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingUser(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateRole}>
              Update Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {deletingUser?.email}? This will also delete all their notes. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingUser(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}