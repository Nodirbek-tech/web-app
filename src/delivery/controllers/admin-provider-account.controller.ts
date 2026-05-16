import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminRole } from '../../common/enums/user-role.enum';
import { ProviderAccountService } from '../services/provider-account.service';
import { CreateProviderAccountDto } from '../dto/create-provider-account.dto';
import { UpdateProviderAccountDto } from '../dto/update-provider-account.dto';
import { SetProviderAccountStatusDto } from '../dto/set-provider-account-status.dto';
import { ProviderAccountQueryDto } from '../dto/provider-account-query.dto';

@ApiTags('Admin Delivery Accounts')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/delivery/accounts')
export class AdminProviderAccountController {
  constructor(private readonly service: ProviderAccountService) {}

  @Get()
  @ApiOperation({ summary: 'List all delivery provider accounts' })
  @ApiResponse({ status: 200, description: 'Paginated provider account list' })
  listAccounts(@Query() query: ProviderAccountQueryDto) {
    return this.service.listAccounts(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get delivery provider account by ID' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Provider account detail' })
  @ApiResponse({ status: 404, description: 'Not found' })
  getAccountById(@Param('id') id: string) {
    return this.service.getAccountById(id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a delivery provider account' })
  @ApiResponse({ status: 201, description: 'Account created' })
  createAccount(@Body() dto: CreateProviderAccountDto) {
    return this.service.createAccount(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update delivery provider account fields' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Account updated' })
  @ApiResponse({ status: 404, description: 'Not found' })
  updateAccount(@Param('id') id: string, @Body() dto: UpdateProviderAccountDto) {
    return this.service.updateAccount(id, dto);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set delivery provider account status' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Status updated' })
  @ApiResponse({ status: 404, description: 'Not found' })
  setStatus(@Param('id') id: string, @Body() dto: SetProviderAccountStatusDto) {
    return this.service.setStatus(id, dto.status, dto.reason);
  }

  @Patch(':id/link-inventory')
  @ApiOperation({ summary: 'Link an inventory account to this provider account' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Inventory account linked' })
  @ApiResponse({ status: 400, description: 'Inventory account not found' })
  @ApiResponse({ status: 404, description: 'Provider account not found' })
  linkInventoryAccount(
    @Param('id') id: string,
    @Body('inventoryAccountId') inventoryAccountId: string,
  ) {
    return this.service.linkInventoryAccount(id, inventoryAccountId);
  }

  @Delete(':id/link-inventory')
  @ApiOperation({ summary: 'Unlink inventory account from this provider account' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Inventory account unlinked' })
  @ApiResponse({ status: 404, description: 'Not found' })
  unlinkInventoryAccount(@Param('id') id: string) {
    return this.service.unlinkInventoryAccount(id);
  }

  @Get(':id/session')
  @ApiOperation({ summary: 'Get session diagnostics for a provider account (Phase 22C foundation)' })
  @ApiParam({ name: 'id', description: 'Provider account ID' })
  @ApiResponse({ status: 200, description: 'Session diagnostics (no real session implemented)' })
  @ApiResponse({ status: 404, description: 'Not found' })
  getSessionDiagnostics(@Param('id') id: string) {
    return this.service.getSessionDiagnostics(id);
  }
}
