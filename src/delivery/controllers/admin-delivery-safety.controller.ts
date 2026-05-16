import {
  Body,
  Controller,
  Get,
  Param,
  Post,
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
import { DeliverySafetyService } from '../services/delivery-safety.service';
import { SafetyCooldownDto } from '../dto/safety-cooldown.dto';

@ApiTags('Admin Delivery Safety')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/delivery/safety')
export class AdminDeliverySafetyController {
  constructor(private readonly safetyService: DeliverySafetyService) {}

  @Get()
  @ApiOperation({ summary: 'List safety states for all provider accounts' })
  @ApiResponse({ status: 200, description: 'All safety states with provider account info' })
  async listAll() {
    return this.safetyService.listAllSafetyStates();
  }

  @Get('summary')
  @ApiOperation({ summary: 'Safety summary: counts by status, highest failure/request rates' })
  @ApiResponse({ status: 200, description: 'Aggregated safety summary' })
  async getSummary() {
    return this.safetyService.getSafetySummary();
  }

  @Get('diagnostics')
  @ApiOperation({ summary: 'Safety diagnostics: expired cooldowns, circuit-open providers, stale states' })
  @ApiResponse({ status: 200, description: 'Safety diagnostics report' })
  async getDiagnostics() {
    return this.safetyService.getSafetyDiagnostics();
  }

  @Get(':providerAccountId')
  @ApiParam({ name: 'providerAccountId', description: 'Provider account ID' })
  @ApiOperation({ summary: 'Get or initialize safety state for a provider account' })
  @ApiResponse({ status: 200, description: 'Safety evaluation result' })
  async getOne(@Param('providerAccountId') providerAccountId: string) {
    return this.safetyService.evaluateProviderSafety(providerAccountId);
  }

  @Post(':providerAccountId/cooldown')
  @ApiParam({ name: 'providerAccountId', description: 'Provider account ID' })
  @ApiOperation({ summary: 'Trigger manual cooldown for a provider account' })
  @ApiResponse({ status: 201, description: 'Cooldown triggered' })
  async triggerCooldown(
    @Param('providerAccountId') providerAccountId: string,
    @Body() dto: SafetyCooldownDto,
  ) {
    await this.safetyService.getOrCreateSafetyState(providerAccountId);
    await this.safetyService.triggerCooldown(
      providerAccountId,
      dto.minutes,
      dto.reason,
    );
    return this.safetyService.evaluateProviderSafety(providerAccountId);
  }

  @Post(':providerAccountId/reset')
  @ApiParam({ name: 'providerAccountId', description: 'Provider account ID' })
  @ApiOperation({ summary: 'Reset safety state: clears cooldown, failures, circuit breaker' })
  @ApiResponse({ status: 201, description: 'Safety state reset' })
  async reset(@Param('providerAccountId') providerAccountId: string) {
    await this.safetyService.resetProviderSafety(providerAccountId);
    return this.safetyService.evaluateProviderSafety(providerAccountId);
  }

  @Post(':providerAccountId/failure')
  @ApiParam({ name: 'providerAccountId', description: 'Provider account ID' })
  @ApiOperation({ summary: 'Simulate a delivery failure (increments counters, may open circuit breaker)' })
  @ApiResponse({ status: 201, description: 'Failure registered' })
  async simulateFailure(@Param('providerAccountId') providerAccountId: string) {
    await this.safetyService.registerDeliveryFailure(providerAccountId, 'Manual simulation');
    return this.safetyService.evaluateProviderSafety(providerAccountId);
  }

  @Post(':providerAccountId/success')
  @ApiParam({ name: 'providerAccountId', description: 'Provider account ID' })
  @ApiOperation({ summary: 'Simulate a delivery success (increments success count, resets consecutive failures)' })
  @ApiResponse({ status: 201, description: 'Success registered' })
  async simulateSuccess(@Param('providerAccountId') providerAccountId: string) {
    await this.safetyService.registerDeliverySuccess(providerAccountId);
    return this.safetyService.evaluateProviderSafety(providerAccountId);
  }
}
