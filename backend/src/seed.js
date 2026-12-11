import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';

const seedAccounts = [
  {
    name: 'System Admin',
    email: 'admin@helpdesk.local',
    password: 'AdminPassword123!',
    role: 'admin',
    department: 'IT Administration',
  },
  {
    name: 'Alex Technician',
    email: 'tech@helpdesk.local',
    password: 'TechPassword123!',
    role: 'technician',
    department: 'IT Support',
  },
  {
    name: 'Student User',
    email: 'user@helpdesk.local',
    password: 'UserPassword123!',
    role: 'user',
    department: 'Computer Science',
  },
];

const runSeed = async () => {
  try {
    await connectDB();

    for (const account of seedAccounts) {
      const existing = await User.findOne({ email: account.email });
      if (existing) {
        console.log(`Skipping existing account: ${account.email}`);
        continue;
      }

      const passwordHash = await bcrypt.hash(account.password, 10);
      await User.create({
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
        department: account.department,
      });

      console.log(`Created ${account.role} account: ${account.email} (password: ${account.password})`);
    }

    console.log('Seed completed. Change default passwords in production!');
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

runSeed();
