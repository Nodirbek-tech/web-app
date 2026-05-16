import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiProperty,
  ApiPropertyOptional,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AdminRole } from '../common/enums/user-role.enum';
import { InventoryRoutingService } from './inventory-routing.service';

class TestRoutingDto {
  @ApiProperty({ example: 100, description: 'Number of Stars required' })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  quantity: number;

  @ApiPropertyOptional({ example: 'TELEGRAM_STARS', description: 'Product type (informational)' })
  @IsOptional()
  @IsString()
  productType?: string;

  @ApiPropertyOptional({ description: 'Preferred account ID to try first' })
  @IsOptional()
  @IsString()
  preferredAccountId?: string;
}

@ApiTags('Admin - Inventory Routing')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/inventory/routing')
export class InventoryRoutingController {
  constructor(private readonly routingService: InventoryRoutingService) {}

  @Get('providers')
  @ApiOperation({ summary: 'List all provider accounts with health status and routing info' })
  @ApiResponse({ status: 200, description: 'Returns provider diagnostics for all accounts' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listProviders() {
    return this.routingService.getProviderDiagnostics();
  }

  @Get('providers/:id')
  @ApiOperation({ summary: 'Get routing details for a specific provider account' })
  @ApiParam({ name: 'id', description: 'Inventory account ID' })
  @ApiResponse({ status: 200, description: 'Returns detailed routing info for the account' })
  @ApiResponse({ status: 404, description: 'Account not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async getProvider(@Param('id') id: string) {
    const result = await this.routingService.getProviderDiagnosticsById(id);
    if (!result) throw new NotFoundException(`Provider account ${id} not found`);
    return result;
  }

  @Post('test')
  @ApiOperation({ summary: 'Test routing decision for a given quantity and product type' })
  @ApiResponse({ status: 200, description: 'Returns routing test result with eligible/excluded providers' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async testRouting(@Body() dto: TestRoutingDto) {
    const [allEligibility, routingResult] = await Promise.all([
      this.routingService.getEligibleAccounts(dto.quantity),
      this.routingService.selectProviderForOrder({
        quantity: dto.quantity,
        productType: dto.productType,
        preferredAccountId: dto.preferredAccountId,
      }),
    ]);

    const eligibleProviders = allEligibility.filter((e) => e.eligible);
    const excludedProviders = allEligibility.filter((e) => !e.eligible);

    return {
      input: {
        quantity: dto.quantity,
        productType: dto.productType ?? 'TELEGRAM_STARS',
        preferredAccountId: dto.preferredAccountId ?? null,
      },
      decision: routingResult,
      eligibleProviders: eligibleProviders.map((e) => ({
        accountId: e.accountId,
        accountName: e.accountName,
        healthStatus: e.healthStatus,
        availableStars: e.availableStars,
        priority: e.priority,
        preferredForFulfillment: e.preferredForFulfillment,
        routingScore: e.routingScore,
        warnings: e.warnings,
      })),
      excludedProviders: excludedProviders.map((e) => ({
        accountId: e.accountId,
        accountName: e.accountName,
        healthStatus: e.healthStatus,
        availableStars: e.availableStars,
        exclusionReason: e.exclusionReason,
      })),
      summary: {
        totalProviders: allEligibility.length,
        eligibleCount: eligibleProviders.length,
        excludedCount: excludedProviders.length,
      },
    };
  }
}
