import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { Roles, RolesGuard } from '../../common/guards/roles.guard';
import { AdminRole } from '../../common/enums/user-role.enum';
import { DeliveryRoutingService } from '../services/delivery-routing.service';
import { DeliveryRouteTestDto } from '../dto/delivery-route-test.dto';

@ApiTags('Admin Delivery Routing')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(AdminRole.ADMIN, AdminRole.SUPER_ADMIN)
@Controller('admin/delivery/routing')
export class AdminDeliveryRoutingController {
  constructor(private readonly deliveryRouting: DeliveryRoutingService) {}

  @Post('test')
  @ApiOperation({ summary: 'Simulate delivery routing without mutating inventory or balances' })
  @ApiResponse({ status: 201, description: 'Delivery route plan' })
  async testRoute(@Body() dto: DeliveryRouteTestDto) {
    return this.deliveryRouting.simulateRoute(dto);
  }

  @Get('summary')
  @ApiOperation({ summary: 'Get delivery routing summary: provider account counts and health' })
  @ApiResponse({ status: 200, description: 'Routing summary statistics' })
  async getSummary() {
    return this.deliveryRouting.getRoutingSummary();
  }

  @Get('providers')
  @ApiOperation({ summary: 'Get joined view: provider accounts + linked inventory + delivery provider health' })
  @ApiResponse({ status: 200, description: 'Joined provider view' })
  async getProvidersJoinedView() {
    return this.deliveryRouting.getProvidersJoinedView();
  }
}
