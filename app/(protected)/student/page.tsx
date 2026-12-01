import {requireRole} from '@/lib/auth-session';
import {StudentPrograms} from '@/components/student-programs';
export default async function Page(){const {user}=await requireRole('STUDENT');return <StudentPrograms studentId={user.id}/>;}
