require('dotenv').config();
const mongoose = require('mongoose');
const Port = require('../models/Port');
const Plant = require('../models/Plant');
const logger = require('../config/logger');

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    logger.info('✓ MongoDB Connected for seeding');
  } catch (error) {
    logger.error('MongoDB connection error:', error);
    process.exit(1);
  }
};

const seedPorts = async () => {
  const ports = [
    {
      name: 'Paradip Port',
      code: 'INPRD',
      location: {
        state: 'Odisha',
        coordinates: {
          latitude: 20.2961,
          longitude: 86.6977
        }
      },
      capacity: {
        coal: 65000,
        limestone: 30000
      },
      berths: {
        coal: 4,
        limestone: 2,
        available: 3
      },
      dischargingRate: {
        coal: 8500,
        limestone: 5000
      },
      charges: {
        portCharges: 450,
        demurrageRate: 12000,
        storageCharges: 50
      },
      railConnectivity: 'excellent',
      currentStatus: {
        occupancy: 72,
        congestion: 68,
        avgWaitTime: 8,
        vesselsAtPort: 3,
        railRakesAvailable: 12
      },
      weatherConditions: {
        condition: 'Clear',
        impactLevel: 'none',
        lastUpdated: new Date()
      },
      specialRules: [],
      isActive: true
    },
    {
      name: 'Haldia Port',
      code: 'INHAL',
      location: {
        state: 'West Bengal',
        coordinates: {
          latitude: 22.0333,
          longitude: 88.1000
        }
      },
      capacity: {
        coal: 55000,
        limestone: 25000
      },
      berths: {
        coal: 3,
        limestone: 1,
        available: 2
      },
      dischargingRate: {
        coal: 7200,
        limestone: 4500
      },
      charges: {
        portCharges: 420,
        demurrageRate: 11500,
        storageCharges: 45
      },
      railConnectivity: 'good',
      currentStatus: {
        occupancy: 65,
        congestion: 58,
        avgWaitTime: 12,
        vesselsAtPort: 2,
        railRakesAvailable: 8
      },
      weatherConditions: {
        condition: 'Clear',
        impactLevel: 'none',
        lastUpdated: new Date()
      },
      specialRules: ['Haldia Second Rule - Always discharge second'],
      isActive: true
    },
    {
      name: 'Vizag Port',
      code: 'INVTZ',
      location: {
        state: 'Andhra Pradesh',
        coordinates: {
          latitude: 17.6868,
          longitude: 83.2185
        }
      },
      capacity: {
        coal: 70000,
        limestone: 35000
      },
      berths: {
        coal: 5,
        limestone: 2,
        available: 4
      },
      dischargingRate: {
        coal: 9000,
        limestone: 5500
      },
      charges: {
        portCharges: 480,
        demurrageRate: 12500,
        storageCharges: 55
      },
      railConnectivity: 'excellent',
      currentStatus: {
        occupancy: 58,
        congestion: 45,
        avgWaitTime: 6,
        vesselsAtPort: 4,
        railRakesAvailable: 15
      },
      weatherConditions: {
        condition: 'Clear',
        impactLevel: 'none',
        lastUpdated: new Date()
      },
      specialRules: [],
      isActive: true
    },
    {
      name: 'Chennai Port',
      code: 'INCHE',
      location: {
        state: 'Tamil Nadu',
        coordinates: {
          latitude: 13.0827,
          longitude: 80.2707
        }
      },
      capacity: {
        coal: 50000,
        limestone: 20000
      },
      berths: {
        coal: 3,
        limestone: 1,
        available: 2
      },
      dischargingRate: {
        coal: 7500,
        limestone: 4000
      },
      charges: {
        portCharges: 440,
        demurrageRate: 11000,
        storageCharges: 48
      },
      railConnectivity: 'good',
      currentStatus: {
        occupancy: 48,
        congestion: 42,
        avgWaitTime: 10,
        vesselsAtPort: 2,
        railRakesAvailable: 10
      },
      weatherConditions: {
        condition: 'Clear',
        impactLevel: 'none',
        lastUpdated: new Date()
      },
      specialRules: [],
      isActive: true
    }
  ];

  try {
    await Port.deleteMany({});
    const createdPorts = await Port.insertMany(ports);
    logger.info(`✓ ${createdPorts.length} ports seeded successfully`);
    return createdPorts;
  } catch (error) {
    logger.error('Error seeding ports:', error);
    throw error;
  }
};

const seedPlants = async (ports) => {
  // Create a map of port codes to IDs
  const portMap = {};
  ports.forEach(port => {
    portMap[port.code] = port._id;
  });

  const plants = [
    {
      name: 'Jamshedpur Steel Plant',
      code: 'JSP',
      location: {
        state: 'Jharkhand',
        city: 'Jamshedpur',
        coordinates: {
          latitude: 22.8046,
          longitude: 86.2029
        }
      },
      capacity: {
        steelProduction: 4.8,
        coalStorage: 120000,
        limestoneStorage: 50000
      },
      currentStock: {
        coal: {
          quantity: 95000,
          lastUpdated: new Date(),
          daysOfStock: 112
        },
        limestone: {
          quantity: 42000,
          lastUpdated: new Date(),
          daysOfStock: 233
        }
      },
      consumption: {
        coal: 850,
        limestone: 180
      },
      production: {
        target: 4.8,
        current: 4.6,
        efficiency: 95.8
      },
      qualityRequirements: {
        coal: {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        limestone: {
          minCaCO3: 90,
          maxSiO2: 5,
          maxMgO: 3
        }
      },
      thresholds: {
        minCoalStock: 60000,
        minLimestoneStock: 25000,
        criticalLevel: 30
      },
      railConnections: [
        {
          port: portMap['INPRD'],
          distance: 420,
          avgTransitTime: 18,
          freightRate: 850
        },
        {
          port: portMap['INHAL'],
          distance: 280,
          avgTransitTime: 12,
          freightRate: 680
        }
      ],
      status: 'operational',
      isActive: true
    },
    {
      name: 'Rourkela Steel Plant',
      code: 'RSP',
      location: {
        state: 'Odisha',
        city: 'Rourkela',
        coordinates: {
          latitude: 22.2604,
          longitude: 84.8536
        }
      },
      capacity: {
        steelProduction: 4.5,
        coalStorage: 110000,
        limestoneStorage: 45000
      },
      currentStock: {
        coal: {
          quantity: 48000,
          lastUpdated: new Date(),
          daysOfStock: 59
        },
        limestone: {
          quantity: 22000,
          lastUpdated: new Date(),
          daysOfStock: 126
        }
      },
      consumption: {
        coal: 820,
        limestone: 175
      },
      production: {
        target: 4.5,
        current: 4.2,
        efficiency: 93.3
      },
      qualityRequirements: {
        coal: {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        limestone: {
          minCaCO3: 90,
          maxSiO2: 5,
          maxMgO: 3
        }
      },
      thresholds: {
        minCoalStock: 55000,
        minLimestoneStock: 22000,
        criticalLevel: 30
      },
      railConnections: [
        {
          port: portMap['INPRD'],
          distance: 340,
          avgTransitTime: 15,
          freightRate: 720
        },
        {
          port: portMap['INVTZ'],
          distance: 720,
          avgTransitTime: 30,
          freightRate: 1100
        }
      ],
      status: 'operational',
      isActive: true
    },
    {
      name: 'Bokaro Steel Plant',
      code: 'BSL',
      location: {
        state: 'Jharkhand',
        city: 'Bokaro',
        coordinates: {
          latitude: 23.6693,
          longitude: 86.1511
        }
      },
      capacity: {
        steelProduction: 4.0,
        coalStorage: 100000,
        limestoneStorage: 40000
      },
      currentStock: {
        coal: {
          quantity: 78000,
          lastUpdated: new Date(),
          daysOfStock: 100
        },
        limestone: {
          quantity: 35000,
          lastUpdated: new Date(),
          daysOfStock: 212
        }
      },
      consumption: {
        coal: 780,
        limestone: 165
      },
      production: {
        target: 4.0,
        current: 3.9,
        efficiency: 97.5
      },
      qualityRequirements: {
        coal: {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        limestone: {
          minCaCO3: 90,
          maxSiO2: 5,
          maxMgO: 3
        }
      },
      thresholds: {
        minCoalStock: 50000,
        minLimestoneStock: 20000,
        criticalLevel: 30
      },
      railConnections: [
        {
          port: portMap['INPRD'],
          distance: 480,
          avgTransitTime: 20,
          freightRate: 900
        },
        {
          port: portMap['INHAL'],
          distance: 320,
          avgTransitTime: 14,
          freightRate: 750
        }
      ],
      status: 'operational',
      isActive: true
    },
    {
      name: 'Durgapur Steel Plant',
      code: 'DSP',
      location: {
        state: 'West Bengal',
        city: 'Durgapur',
        coordinates: {
          latitude: 23.5204,
          longitude: 87.3119
        }
      },
      capacity: {
        steelProduction: 3.2,
        coalStorage: 90000,
        limestoneStorage: 35000
      },
      currentStock: {
        coal: {
          quantity: 52000,
          lastUpdated: new Date(),
          daysOfStock: 80
        },
        limestone: {
          quantity: 24000,
          lastUpdated: new Date(),
          daysOfStock: 171
        }
      },
      consumption: {
        coal: 650,
        limestone: 140
      },
      production: {
        target: 3.2,
        current: 3.0,
        efficiency: 93.8
      },
      qualityRequirements: {
        coal: {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        limestone: {
          minCaCO3: 90,
          maxSiO2: 5,
          maxMgO: 3
        }
      },
      thresholds: {
        minCoalStock: 45000,
        minLimestoneStock: 18000,
        criticalLevel: 30
      },
      railConnections: [
        {
          port: portMap['INHAL'],
          distance: 180,
          avgTransitTime: 8,
          freightRate: 550
        }
      ],
      status: 'operational',
      isActive: true
    },
    {
      name: 'Bhilai Steel Plant',
      code: 'BSP',
      location: {
        state: 'Chhattisgarh',
        city: 'Bhilai',
        coordinates: {
          latitude: 21.2094,
          longitude: 81.3797
        }
      },
      capacity: {
        steelProduction: 5.2,
        coalStorage: 130000,
        limestoneStorage: 55000
      },
      currentStock: {
        coal: {
          quantity: 88000,
          lastUpdated: new Date(),
          daysOfStock: 96
        },
        limestone: {
          quantity: 48000,
          lastUpdated: new Date(),
          daysOfStock: 246
        }
      },
      consumption: {
        coal: 920,
        limestone: 195
      },
      production: {
        target: 5.2,
        current: 5.0,
        efficiency: 96.2
      },
      qualityRequirements: {
        coal: {
          minGCV: 6500,
          maxAsh: 18,
          maxSulfur: 0.8
        },
        limestone: {
          minCaCO3: 90,
          maxSiO2: 5,
          maxMgO: 3
        }
      },
      thresholds: {
        minCoalStock: 65000,
        minLimestoneStock: 28000,
        criticalLevel: 30
      },
      railConnections: [
        {
          port: portMap['INVTZ'],
          distance: 580,
          avgTransitTime: 24,
          freightRate: 950
        },
        {
          port: portMap['INCHE'],
          distance: 1180,
          avgTransitTime: 48,
          freightRate: 1500
        }
      ],
      status: 'operational',
      isActive: true
    }
  ];

  try {
    await Plant.deleteMany({});
    const createdPlants = await Plant.insertMany(plants);
    logger.info(`✓ ${createdPlants.length} plants seeded successfully`);
    return createdPlants;
  } catch (error) {
    logger.error('Error seeding plants:', error);
    throw error;
  }
};

const updatePortDistances = async (ports, plants) => {
  try {
    // Update each port with distances to plants
    for (const port of ports) {
      const distanceToPlants = [];
      
      for (const plant of plants) {
        // Find the rail connection from plant to this port
        const connection = plant.railConnections.find(
          rc => rc.port.toString() === port._id.toString()
        );
        
        if (connection) {
          distanceToPlants.push({
            plant: plant._id,
            distance: connection.distance,
            railFreightRate: connection.freightRate
          });
        }
      }
      
      port.distanceToPlants = distanceToPlants;
      await port.save();
    }
    
    logger.info('✓ Port distances updated successfully');
  } catch (error) {
    logger.error('Error updating port distances:', error);
    throw error;
  }
};

const seedAll = async () => {
  try {
    await connectDB();
    
    logger.info('🌱 Starting database seeding...');
    
    const ports = await seedPorts();
    const plants = await seedPlants(ports);
    await updatePortDistances(ports, plants);
    
    logger.info('🎉 Database seeding completed successfully!');
    logger.info(`   - ${ports.length} ports created`);
    logger.info(`   - ${plants.length} plants created`);
    
    process.exit(0);
  } catch (error) {
    logger.error('❌ Seeding failed:', error);
    process.exit(1);
  }
};

// Run seeding
seedAll();
