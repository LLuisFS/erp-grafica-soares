import { randomBytes, scryptSync } from 'node:crypto';
import { inArray } from 'drizzle-orm';
import { db, queryClient } from './client';
import { roles, users } from './schema';

/** Gera hash salted no formato `scrypt:<salt>:<key>`, compatível com `PasswordService.verify` em `@soares/api`. */
function hashSecret(plainText: string): string {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = scryptSync(plainText, salt, 64).toString('hex');
  return `scrypt:${salt}:${derivedKey}`;
}

interface TestUserSeed {
  id: string;
  roleName: 'GERENTE' | 'ATENDENTE' | 'ARTE_FINALISTA' | 'OPERADOR_MAQUINA';
  name: string;
  email: string;
  password: string;
  pin?: string;
  maxDiscountPct: string;
  commissionPct: string;
}

const TEST_USERS: TestUserSeed[] = [
  {
    id: '20000000-0000-4000-8000-000000000002',
    roleName: 'GERENTE',
    name: 'Gerente Teste',
    email: 'gerente@graficasoares.com.br',
    password: 'Gerente@Soares2026',
    pin: '5678',
    maxDiscountPct: '25.00',
    commissionPct: '0.00',
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    roleName: 'ATENDENTE',
    name: 'Atendente Teste',
    email: 'atendente@graficasoares.com.br',
    password: 'Atendente@Soares2026',
    maxDiscountPct: '5.00',
    commissionPct: '3.00',
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    roleName: 'ARTE_FINALISTA',
    name: 'Arte-Finalista Teste',
    email: 'arte@graficasoares.com.br',
    password: 'Arte@Soares2026',
    maxDiscountPct: '0.00',
    commissionPct: '0.00',
  },
  {
    id: '20000000-0000-4000-8000-000000000005',
    roleName: 'OPERADOR_MAQUINA',
    name: 'Operador de Máquina Teste',
    email: 'operador@graficasoares.com.br',
    password: 'Operador@Soares2026',
    maxDiscountPct: '0.00',
    commissionPct: '0.00',
  },
];

async function seedTestUsers() {
  console.log('Criando usuários de teste (GERENTE, ATENDENTE, ARTE_FINALISTA, OPERADOR_MAQUINA)...');

  const roleNames = TEST_USERS.map((u) => u.roleName);
  const roleRows = await db
    .select({ id: roles.id, name: roles.name })
    .from(roles)
    .where(inArray(roles.name, roleNames));

  const roleIdByName = new Map(roleRows.map((r) => [r.name, r.id]));

  for (const user of TEST_USERS) {
    const roleId = roleIdByName.get(user.roleName);
    if (!roleId) {
      throw new Error(
        `Cargo "${user.roleName}" não encontrado em roles. Execute primeiro "pnpm --filter @soares/database db:seed".`,
      );
    }

    await db
      .insert(users)
      .values({
        id: user.id,
        roleId,
        name: user.name,
        email: user.email,
        passwordHash: hashSecret(user.password),
        approvalPinHash: user.pin ? hashSecret(user.pin) : null,
        maxDiscountPct: user.maxDiscountPct,
        commissionPct: user.commissionPct,
        active: true,
      })
      .onConflictDoNothing();
  }

  console.log('Seed de usuários de teste concluído!');
}

seedTestUsers()
  .catch((error) => {
    console.error('Erro ao executar seed de usuários de teste:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await queryClient.end();
  });
