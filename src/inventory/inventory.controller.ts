import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { InventoryService } from './inventory.service';
import { CreateInventoryAccountDto } from './dto/create-inventory-account.dto';
import { AdjustInventoryDto } from './dto/adjust-inventory.dto';

@ApiTags('Admin - Inventory')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get('accounts')
  @ApiOperation({ summary: 'List all inventory accounts' })
  @ApiResponse({ status: 200, description: 'Returns all inventory accounts with ledger entry counts' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listAccounts() {
    return this.inventoryService.listAccounts();
  }

  @Post('accounts')
  @ApiOperation({ summary: 'Create a new inventory account' })
  @ApiResponse({ status: 201, description: 'Returns the created inventory account' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async createAccount(@Body() dto: CreateInventoryAccountDto) {
    return this.inventoryService.createAccount(dto);
  }

  @Get('ledger')
  @ApiOperation({ summary: 'List ledger entries (optionally filtered by account)' })
  @ApiQuery({ name: 'accountId', required: false, type: String, description: 'Filter by inventory account ID' })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 50 })
  @ApiQuery({ name: 'offset', required: false, type: Number, example: 0 })
  @ApiResponse({ status: 200, description: 'Returns paginated ledger entries' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getLedger(
    @Query('accountId') accountId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.inventoryService.getLedger(
      accountId,
      limit ? Math.max(1, parseInt(limit, 10) || 50) : 50,
      offset ? Math.max(0, parseInt(offset, 10) || 0) : 0,
    );
  }

  @Post('accounts/:id/adjust')
  @ApiOperation({ summary: 'Adjust available stars balance for an inventory account' })
  @ApiParam({ name: 'id', description: 'Inventory account ID' })
  @ApiResponse({ status: 200, description: 'Returns updated inventory account' })
  @ApiResponse({ status: 400, description: 'Invalid amount or would cause negative balance' })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async adjustAccount(
    @Param('id') id: string,
    @Body() dto: AdjustInventoryDto,
  ) {
    return this.inventoryService.adjustAccount(id, dto);
  }
}
